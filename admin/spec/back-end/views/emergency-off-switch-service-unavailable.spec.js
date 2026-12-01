const ejs = require('ejs')
const fs = require('fs')
const path = require('path')

const template = fs.readFileSync(path.join(__dirname, '../../../views/availability/emergency-off-switch-service-unavailable.ejs'), 'utf8')

describe('emergency holding page', () => {
  test.each([true, false])('pupil sign out returns to pupil sign-in, even with admin session: %s', (isAuthenticated) => {
    const html = ejs.render(template, {
      isAuthenticated,
      isPupil: true,
      pupilAppURL: 'https://pupil.example.com/',
      partial: () => ''
    })
    expect(html).toMatch(/href="https:\/\/pupil\.example\.com\/sign-in">Sign out<\/a>/)
    expect(html).not.toContain('href="/sign-out"')
  })

  test('staff sign out uses the admin sign-out route', () => {
    const html = ejs.render(template, { isAuthenticated: true, isPupil: false, partial: () => '' })
    expect(html).toMatch(/href="\/sign-out">Sign out<\/a>/)
  })

  test('does not show sign out to an unauthenticated non-pupil visitor', () => {
    const html = ejs.render(template, { isAuthenticated: false, isPupil: false, partial: () => '' })
    expect(html).not.toContain('>Sign out</a>')
  })

  test.each([undefined, 'not-a-url', 'javascript:alert(1)'])('rejects invalid pupil app URL %s', (pupilAppURL) => {
    expect(() => ejs.render(template, { isAuthenticated: false, isPupil: true, pupilAppURL, partial: () => '' })).toThrow()
  })
})
