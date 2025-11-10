import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';

export interface Branch {
  id: number;
  name: string;
}

@Injectable({
  providedIn: 'root'
})

export class RegistrationFormService {

  http = inject(HttpClient);

  url = "https://localhost:7299/api/"

  getBranches(): Observable<Branch[]> {
    return this.http.get<Branch[]>(this.url + "Registration/GetBranches");
  }

  checkIfUsernameUnique(username: string): Observable<boolean>
  {
    return this.http
      .get<{ available: boolean } | boolean>(this.url + "Registration/checkIfUsernameUnique", { params: { username: username } })
      .pipe(map(res => (typeof res === 'boolean' ? res : !!res.available)));
  }

  submitRegistration(payload: any) {
    return this.http.post(this.url + "Registration/RegisterNewUser", payload, { responseType: 'text' });
  }
}

export type RegistrationPayload = {
  companyName: string;
  branchId: number;
  firstName: string;
  lastName: string;
  userName: string;
  password: string;
  email: string | null;
};
