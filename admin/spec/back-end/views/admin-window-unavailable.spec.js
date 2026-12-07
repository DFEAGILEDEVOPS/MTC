const ejs = require('ejs')
const fs = require('fs')
const path = require('path')

const template = fs.readFileSync(path.join(__dirname, '../../../views/availability/admin-window-unavailable.ejs'), 'utf8')

describe('admin window unavailable page', () => {
  afterEach(() => {
    jest.useRealTimers()
  })

  test.each([
    ['2027-01-01T00:00:00Z', 'April 2027'],
    ['2027-04-30T23:59:59Z', 'April 2027'],
    ['2027-05-01T00:00:00Z', 'April'],
    ['2027-07-31T23:59:59Z', 'April'],
    ['2027-08-01T00:00:00Z', 'April 2028'],
    ['2027-12-31T23:59:59Z', 'April 2028'],
    ['2028-01-01T00:00:00Z', 'April 2028']
  ])('shows the opening date on %s', (date, openingDate) => {
    jest.useFakeTimers('modern').setSystemTime(new Date(date))
    const html = ejs.render(template, { isAuthenticated: false, guidancePdf: '', partial: () => '' })

    expect(html).toContain(`The multiplication tables check service opens in ${openingDate} for maintained schools, special schools and academies (including free schools) with year 4 pupils.`)
  })
})
