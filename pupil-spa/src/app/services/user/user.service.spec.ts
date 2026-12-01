import { TestBed } from '@angular/core/testing'
import { HttpErrorResponse } from '@angular/common/http'
import { UserService } from './user.service'
import { StorageService } from '../storage/storage.service'
import { default as mockLoginResponseBody } from '../../login.userService.response.mock.json'
import {
  ConfigStorageKey,
  PupilStorageKey,
  QuestionsStorageKey,
  SchoolStorageKey
} from '../storage/storageKey'
import { HttpService } from '../http/http.service'
import { APP_INITIALIZER } from '@angular/core'
import { APP_CONFIG, loadConfigMockService } from '../config/config.service'
import { Meta } from '@angular/platform-browser'
import { AuditServiceMock } from '../audit/audit.service.mock'
import { AuditService } from '../audit/audit.service'
import { AuditEntryFactory, LoginSuccessAuditEntryClass } from '../audit/auditEntry'
import { ServiceAvailabilityService } from '../service-availability/service-availability.service'

let userService: UserService
let storageService: StorageService
const questionsDataKey = new QuestionsStorageKey()
const pupilDataKey = new PupilStorageKey()
const configDataKey = new ConfigStorageKey()
const schoolDataKey = new SchoolStorageKey()

describe('UserService', () => {
  let httpServiceSpy: { postJson: jasmine.Spy }
  let storageServiceSpy: {
    clear: jasmine.Spy,
    setConfig: jasmine.Spy,
    setPupil: jasmine.Spy,
    setQuestions: jasmine.Spy,
    setSchool: jasmine.Spy,
    setToken: jasmine.Spy
  }
  let metaServiceSpy: {
    getTag: jasmine.Spy
  }
  let auditService: AuditServiceMock
  let availabilityServiceSpy: jasmine.SpyObj<ServiceAvailabilityService>

  beforeEach(() => {
    httpServiceSpy = jasmine.createSpyObj('HttpService', ['postJson'])
    storageServiceSpy = jasmine.createSpyObj('StorageService',
      ['clear', 'setQuestions', 'setConfig', 'setPupil', 'setSchool', 'setToken', 'getAccessArrangements']
    )
    metaServiceSpy = jasmine.createSpyObj('MetaService', ['getTag'])
    metaServiceSpy.getTag.and.returnValue('some-build-number')
    availabilityServiceSpy = jasmine.createSpyObj('ServiceAvailabilityService', ['ensureAvailable'])
    availabilityServiceSpy.ensureAvailable.and.resolveTo()
    TestBed.configureTestingModule({
      imports: [],
      providers: [
        { provide: APP_INITIALIZER, useFactory: loadConfigMockService, multi: true },
        UserService,
        { provide: StorageService, useValue: storageServiceSpy },
        { provide: HttpService, useValue: httpServiceSpy },
        { provide: ServiceAvailabilityService, useValue: availabilityServiceSpy },
        { provide: Meta, useValue: metaServiceSpy },
        { provide: AuditService, useClass: AuditServiceMock},
        { provide: AuditEntryFactory, useClass: AuditEntryFactory }
      ]
    })

    userService = TestBed.inject(UserService)
    storageService = TestBed.inject(StorageService)
    auditService = TestBed.inject(AuditService)
  })

  describe('login', () => {
    it('should persist response body to storage', async () => {

      httpServiceSpy.postJson.and.returnValue(Promise.resolve(mockLoginResponseBody))
      await userService.login('abc12345', '9999a')

      const questionSpyArgs = storageServiceSpy.setQuestions.calls.argsFor(0)
      const configSpyCalls = storageServiceSpy.setConfig.calls.argsFor(0)
      const pupilSpyArgs = storageServiceSpy.setPupil.calls.argsFor(0)
      const schoolSpyArgs = storageServiceSpy.setSchool.calls.argsFor(0)
      expect(questionSpyArgs[0].toString())
        .toEqual(`${mockLoginResponseBody[questionsDataKey.toString()]}`)
      expect(configSpyCalls[0].toString())
        .toEqual(`${mockLoginResponseBody[configDataKey.toString()]}`)
      expect(pupilSpyArgs[0].toString())
        .toEqual(`${mockLoginResponseBody[pupilDataKey.toString()]}`)
      expect(schoolSpyArgs[0].toString())
        .toEqual(`${mockLoginResponseBody[schoolDataKey.toString()]}`)

      expect(httpServiceSpy.postJson).toHaveBeenCalledTimes(1)
      expect(metaServiceSpy.getTag).toHaveBeenCalledTimes(1)
    })

    it('rejects invalid credentials without checking availability even when the switch is enabled', async () => {
      const authenticationError = new HttpErrorResponse({
        error: { error: 'Unathorised' },
        status: 401,
        statusText: 'Unathorized'
      })
      httpServiceSpy.postJson.and.rejectWith(authenticationError)
      availabilityServiceSpy.ensureAvailable.and.rejectWith({
        status: 503,
        error: { code: 'EMERGENCY_OFF_SWITCH_ENABLED' }
      })

      await expectAsync(userService.login('xxx', 'xxx')).toBeRejectedWith(authenticationError)

      expect(availabilityServiceSpy.ensureAvailable).not.toHaveBeenCalled()
      expect(storageService.setQuestions).not.toHaveBeenCalled()
      expect(httpServiceSpy.postJson).toHaveBeenCalledTimes(1)
    })

    it('waits for authentication then availability before completing browser sign-in', async () => {
      let authenticate: (data: typeof mockLoginResponseBody) => void
      let allowSignIn: () => void
      httpServiceSpy.postJson.and.returnValue(new Promise(resolve => { authenticate = resolve }))
      availabilityServiceSpy.ensureAvailable.and.returnValue(new Promise<void>(resolve => { allowSignIn = resolve }))
      const auditSpy = spyOn(auditService, 'addEntry')

      const login = userService.login('abc12345', '9999a')
      expect(availabilityServiceSpy.ensureAvailable).not.toHaveBeenCalled()

      authenticate(mockLoginResponseBody)
      await Promise.resolve()
      expect(availabilityServiceSpy.ensureAvailable).toHaveBeenCalledTimes(1)
      expect(userService.isLoggedIn()).toBeFalse()
      expect(storageServiceSpy.clear).not.toHaveBeenCalled()
      expect(storageServiceSpy.setToken).not.toHaveBeenCalled()
      expect(storageServiceSpy.setQuestions).not.toHaveBeenCalled()
      expect(auditSpy).not.toHaveBeenCalled()

      allowSignIn()
      await expectAsync(login).toBeResolvedTo(true)
      expect(userService.isLoggedIn()).toBeTrue()
      expect(storageServiceSpy.setToken).toHaveBeenCalledTimes(1)
      expect(auditSpy).toHaveBeenCalledTimes(1)
    })

    for (const error of [
      new HttpErrorResponse({
        status: 503,
        statusText: 'Service temporarily unavailable',
        error: { code: 'EMERGENCY_OFF_SWITCH_ENABLED' }
      }),
      new HttpErrorResponse({
        status: 503,
        statusText: 'Unable to check service availability'
      })
    ]) {
      it(`does not complete browser sign-in on ${error.statusText}`, async () => {
        httpServiceSpy.postJson.and.resolveTo(mockLoginResponseBody)
        availabilityServiceSpy.ensureAvailable.and.rejectWith(error)
        const auditSpy = spyOn(auditService, 'addEntry')

        await expectAsync(userService.login('abc12345', '9999a')).toBeRejectedWith(error)

        expect(httpServiceSpy.postJson).toHaveBeenCalledTimes(1)
        expect(userService.isLoggedIn()).toBeFalse()
        expect(storageServiceSpy.clear).not.toHaveBeenCalled()
        expect(storageServiceSpy.setQuestions).not.toHaveBeenCalled()
        expect(storageServiceSpy.setConfig).not.toHaveBeenCalled()
        expect(storageServiceSpy.setPupil).not.toHaveBeenCalled()
        expect(storageServiceSpy.setSchool).not.toHaveBeenCalled()
        expect(storageServiceSpy.setToken).not.toHaveBeenCalled()
        expect(auditSpy).not.toHaveBeenCalled()
      })
    }

    it('should post expected credentials to correct endpoint', async () => {
      httpServiceSpy.postJson.and.returnValue(Promise.resolve(mockLoginResponseBody))
      const schoolPin = 'abc12345'
      const pupilPin = '9999a'
      const expectedUrl = `${APP_CONFIG.apiBaseUrl}/auth`

      await userService.login(schoolPin, pupilPin)

      expect(httpServiceSpy.postJson).toHaveBeenCalledWith(expectedUrl, {
        schoolPin,
        pupilPin,
        buildVersion: undefined
      })
    })

    it('should add a LoginSucess audit event on successful login', async () => {
      const auditServiceSpy = spyOn(auditService, 'addEntry')

      httpServiceSpy.postJson.and.returnValue(Promise.resolve(mockLoginResponseBody))

      const schoolPin = 'abc12345'
      const pupilPin = '9999a'
      await userService.login(schoolPin, pupilPin)

      expect(auditService.addEntry).toHaveBeenCalled()
      const auditArgs = auditServiceSpy.calls.argsFor(0)
      expect(auditArgs[0] instanceof LoginSuccessAuditEntryClass).toBeTrue()
    })
  })

  describe('logout', () => {
    it('should clear storage on logout', () => {
      userService.logout()
      expect(storageService.clear).toHaveBeenCalled()
    })
  })
})
