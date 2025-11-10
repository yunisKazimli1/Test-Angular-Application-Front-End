import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import {
  AbstractControl,
  AsyncValidatorFn,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators
} from '@angular/forms';
import { Branch, RegistrationFormService, RegistrationPayload } from '../../services/registration-form.service';
import { catchError, map, of } from 'rxjs';

@Component({
  selector: 'app-registration-form',
  standalone: true,
  imports: [ReactiveFormsModule, CommonModule],
  templateUrl: './registration-form.component.html',
  styleUrls: ['./registration-form.component.css']
})
export class RegistrationFormComponent {
  form: FormGroup;
  currentStep = 0;

  branches: Branch[] = [];
  branchesLoadFailed = false;

  private static passwordMatchValidator: ValidatorFn = (
    group: AbstractControl
    ): ValidationErrors | null => {
      const pw = group.get('password')?.value;
      const rep = group.get('passwordWiederholung')?.value;
      if (!pw || !rep) return null;
      return pw === rep ? null : { passwordMismatch: true };
  };

  private usernameUniqueValidator(): AsyncValidatorFn {
    return (group: AbstractControl) => {
      const username = group.value?.trim();
      if (!username) return of(null);

      return this.checkIfUsernameUnique(username).pipe(
        map(isUnique => (isUnique ? null : { usernameIsNotUnique: true })),
        catchError(() => of({ usernameCheckFailed: true }))
      );
    };
  }

  constructor(private fb: FormBuilder, private registrationFormService: RegistrationFormService) {
    const userGroup = this.fb.group(
      {
        firstName: ['', Validators.required],
        lastName: ['', Validators.required],
        username: this.fb.control(
          '',
          [Validators.required, Validators.minLength(3)],
          [this.usernameUniqueValidator()],
        ),
        email: ['', [Validators.email]],
        password: ['', [Validators.required, Validators.minLength(8)]],
        passwordWiederholung: ['', [Validators.required, Validators.minLength(8)]]
      },
      { validators: RegistrationFormComponent.passwordMatchValidator }
    );

    this.form = this.fb.group({
      company: this.fb.group({
        name: ['', Validators.required],
        industry: ['', Validators.required]
      }),
      user: userGroup,
      summary: this.fb.group({}),
      terms: this.fb.group({
        agb: [false, Validators.requiredTrue],
        privacy: [false, Validators.requiredTrue]
      })
    });
  }

  loadBranches() {
    this.registrationFormService.getBranches().subscribe({
      next: (data) => this.branches = data,
      error: () => this.branchesLoadFailed = true
    });
  }

  checkIfUsernameUnique(username: string) {
    return this.registrationFormService.checkIfUsernameUnique(username); 
  }

  ngOnInit(): void {
    this.loadBranches();
  }

  get steps() {
    return [
      { label: 'Firma',     group: this.form.get('company') as FormGroup },
      { label: 'Nutzer',    group: this.form.get('user') as FormGroup },
      { label: 'Übersicht', group: this.form.get('summary') as FormGroup },
      { label: 'AGB',       group: this.form.get('terms') as FormGroup }
    ];
  }

  get industryName(): string {
    const id = +this.form.value?.company?.industry!;
    const match = this.branches?.find(b => b.id === id);
    return match?.name ?? '';
  }

  get activeGroup() {
    return this.steps[this.currentStep].group;
  }

  canGoNext(): boolean {
    return this.currentStep === 2 || this.activeGroup.valid;
  }

  next(): void {
    if (!this.canGoNext()) {
      this.activeGroup.markAllAsTouched();
      return;
    }
    if (this.currentStep < this.steps.length - 1) this.currentStep++;
  }

  prev(): void {
    if (this.currentStep > 0) this.currentStep--;
  }

  goTo(i: number): void {
    if (i <= this.currentStep) {
      this.currentStep = i;
      return;
    }
    const allPrevValid = this.steps.slice(0, i).every(s => s.group.valid);
    if (allPrevValid) this.currentStep = i;
  }

  submit(): void {
    const allValid =
      (this.form.get('company') as FormGroup).valid &&
      (this.form.get('user') as FormGroup).valid &&
      (this.form.get('terms') as FormGroup).valid;

    const company = this.form.get('company')!.value;
    const user = this.form.get('user')!.value;

    if (!allValid) {
      this.form.markAllAsTouched();
      const firstInvalid = ['company', 'user', 'summary', 'terms'].findIndex(
        k => !(this.form.get(k) as FormGroup).valid
      );
      this.currentStep = firstInvalid === -1 ? 0 : firstInvalid;
      return;
    }

    console.log('Payload', this.form.value);

    const payload: RegistrationPayload = {
      companyName: (company.name ?? '').trim(),
      branchId: +company.industry,              
      firstName: (user.firstName ?? '').trim(),
      lastName: (user.lastName ?? '').trim(),
      userName: (user.username ?? '').trim(),
      password: user.password ?? '',
      email: (user.email ?? '').trim() || null 
    };

    this.registrationFormService.submitRegistration(payload).subscribe({
      next: () => {
        alert('Registrierung erfolgreich gespeichert!');
        this.form.reset();
        this.currentStep = 0;
      },
      error: err => {
        console.error(err);
        alert('Fehler beim Speichern!');
      }
    });
  }
}
