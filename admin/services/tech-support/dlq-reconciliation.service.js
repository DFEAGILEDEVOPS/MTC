'use strict'

const config = require('../../config')
const axios = require('axios')

const functionUrl = new URL(config.Functions.Throttled.BaseAdminUrl)
functionUrl.pathname = `${functionUrl.pathname.replace(/\/admin\/functions\/?$/, '')}/api/dlq-reconciliation`
const requestConfig = {
  headers: {
    'x-functions-key': config.Functions.Throttled.MasterKey,
    'Content-Type': 'application/json'
  }
}

// Surface the function's response body, otherwise a 500 only reports "Request failed with status code 500"
function withResponseBody (error) {
  const body = error.response?.data
  if (error.response?.status >= 500 && body !== undefined && body !== '') {
    error.message = `${error.message}: ${typeof body === 'string' ? body : JSON.stringify(body)}`
  }
  return error
}

const service = {
  startRun: async function startRun (mode, requestedBy, previewRunId) {
    const response = await axios.post(functionUrl.toString(), { mode, requestedBy, previewRunId }, { ...requestConfig, timeout: 210000 })
      .catch(error => { throw withResponseBody(error) })
    if (response.status !== 200) throw new Error('Reconciliation run did not return a result')
    return response.data
  },

  getRun: async function getRun (runId, page = 1) {
    const response = await axios.get(functionUrl.toString(), { ...requestConfig, params: { runId, page } })
      .catch(error => { throw withResponseBody(error) })
    return response.data
  },

  listRuns: async function listRuns () {
    const response = await axios.get(functionUrl.toString(), requestConfig)
      .catch(error => { throw withResponseBody(error) })
    return response.data.runs
  }
}

module.exports = service
