'use strict'
const ValidationError = require('../validation-error')
const toBool = require('to-bool')
const accessArrangementsErrorMessages = require('../errors/access-arrangements')
const accessArrangementsDataService = require('../../services/data-access/access-arrangements.data.service')

/**
 * Validates access arrangements data for submission
 * @param {Object} accessArrangementsData
 * @returns {Object}
 */
module.exports.validate = (accessArrangementsData) => {
  const validationError = new ValidationError()
  const {
    pupilUrlSlug,
    accessArrangements: accessArrangementsCodes,
    isEditView
  } = accessArrangementsData

  if (!pupilUrlSlug && !toBool(isEditView)) {
    validationError.addError('pupil-autocomplete-container', accessArrangementsErrorMessages.missingPupilName)
  }
  if ((!accessArrangementsCodes || accessArrangementsCodes.length === 0) && !toBool(isEditView)) {
    validationError.addError('accessArrangementsList', accessArrangementsErrorMessages.missingAccessArrangements)
  }
  const { INVERTED_NUMPAD, NUMPAD_REMOVAL } = accessArrangementsDataService.CODES
  if (Array.isArray(accessArrangementsCodes) &&
    accessArrangementsCodes.includes(INVERTED_NUMPAD) && accessArrangementsCodes.includes(NUMPAD_REMOVAL)) {
    validationError.addError('accessArrangementsList', accessArrangementsErrorMessages.invertedNumpadWithNumpadRemoval)
  }
  return validationError
}
