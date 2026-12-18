import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing'
import { NO_ERRORS_SCHEMA } from '@angular/core'
import { Router } from '@angular/router'

import { AANumpadComponent } from './aa-numpad.component'
import { StorageService } from '../services/storage/storage.service'
import { SpeechService } from '../services/speech/speech.service'
import { SpeechServiceMock } from '../services/speech/speech.service.mock'
import { QuestionServiceMock } from '../services/question/question.service.mock'
import { QuestionService } from '../services/question/question.service'

describe('AANumpadComponent', () => {
  let mockRouter
  let component: AANumpadComponent
  let fixture: ComponentFixture<AANumpadComponent>

  beforeEach(waitForAsync(() => {
    mockRouter = {
      navigate: jasmine.createSpy('navigate')
    }

    const injector = TestBed.configureTestingModule({
      declarations: [AANumpadComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: Router, useValue: mockRouter },
        { provide: QuestionService, useClass: QuestionServiceMock },
        { provide: SpeechService, useClass: SpeechServiceMock },
        StorageService
      ]
    })

    spyOn(injector.inject(StorageService), 'getAccessArrangements').and.returnValue({ fontSize: 'regular', contrast: 'bow' })
  }))

  beforeEach(() => {
    fixture = TestBed.createComponent(AANumpadComponent)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('shows an example of the inverted on-screen number pad', () => {
    const digits = Array.from(fixture.nativeElement.querySelectorAll('#numpad-preview button'))
      .map((b: HTMLElement) => b.textContent.trim())
    expect(digits).toEqual(['7', '8', '9', '4', '5', '6', '1', '2', '3', '0'])
  })

  it('does not offer the pupil a choice of layout', () => {
    expect(fixture.nativeElement.querySelector('input[type=radio]')).toBeNull()
  })

  it('continues to the sign-in-success page on click', () => {
    component.onClick()
    expect(mockRouter.navigate).toHaveBeenCalledWith(['sign-in-success'])
  })
})
