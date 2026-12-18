import { Component, AfterViewInit, OnDestroy, ElementRef } from '@angular/core';
import { Router } from '@angular/router';

import { AccessArrangements } from '../access-arrangements';
import { QuestionService } from '../services/question/question.service';
import { StorageService } from '../services/storage/storage.service';
import { SpeechService } from '../services/speech/speech.service';

/**
 * Tells the pupil that their teacher has given them the inverted on-screen number pad and shows an example.
 * The pupil cannot change this; the teacher removes the arrangement in the admin app if it is not needed.
 */
@Component({
    selector: 'app-aa-numpad',
    templateUrl: './aa-numpad.component.html',
    styleUrls: ['./aa-numpad.component.scss'],
    standalone: false
})
export class AANumpadComponent implements AfterViewInit, OnDestroy {
  accessArrangements: AccessArrangements;
  speechListenerEvent: any;
  readonly previewRows = [['7', '8', '9'], ['4', '5', '6'], ['1', '2', '3']];

  constructor(
    private questionService: QuestionService,
    private router: Router,
    private storageService: StorageService,
    private elRef: ElementRef,
    private speechService: SpeechService
  ) {
    this.accessArrangements = this.storageService.getAccessArrangements();
  }

  onClick() {
    this.router.navigate(['sign-in-success']);
  }

  // wait for the component to be rendered first, before parsing the text
  ngAfterViewInit() {
    if (this.questionService.getConfig().questionReader) {
      this.speechService.speakElement(this.elRef.nativeElement).then(() => {
        this.speechService.focusEndOfSpeech(this.elRef.nativeElement.querySelector('#next'));
      });

      this.speechListenerEvent = this.elRef.nativeElement.addEventListener('focus',
        (event: any) => { this.speechService.focusEventListenerHook(event); },
        true
      );
    }
  }

  async ngOnDestroy(): Promise<void> {
    // stop the current speech process if the page is changed
    if (this.questionService.getConfig().questionReader) {
      await this.speechService.cancel();

      this.elRef.nativeElement.removeEventListener('focus', this.speechListenerEvent, true);
    }
  }
}
