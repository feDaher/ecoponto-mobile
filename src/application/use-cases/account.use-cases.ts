import { UnauthenticatedError, ValidationError, type AppError } from '@/core/errors';
import { err, type Result } from '@/core/result';
import type { User } from '@/domain/entities/user';
import { Phone } from '@/domain/value-objects/phone';

import type { AuthGateway, ProfileUpdate } from '../ports/auth.gateway';
import type { UseCase } from './use-case';

export type UpdateProfileInput = {
  readonly user: User | null;
  readonly data: ProfileUpdate;
};

/** Letters (any accent), spaces and `' . -` — the same rule the API applies. */
const PERSON_TEXT = /^[\p{L}\s'.-]+$/u;

const collapseSpaces = (value: string) => value.trim().replace(/\s+/g, ' ');

/**
 * RB01 — the user keeps their own registration up to date (name, phone, city).
 *
 * Validated here with the API's rules, so a form error never costs a request:
 * full name (first and last), phone with area code, city with letters only.
 */
export class UpdateProfileUseCase implements UseCase<UpdateProfileInput, User> {
  constructor(private readonly auth: AuthGateway) {}

  async execute({ user, data }: UpdateProfileInput): Promise<Result<User, AppError>> {
    if (!user) return err(new UnauthenticatedError('Entre na sua conta para editar o perfil.'));

    const name = collapseSpaces(data.name);
    const words = name.split(' ').filter((word) => /\p{L}/u.test(word));
    if (!PERSON_TEXT.test(name) || words.length < 2) {
      return err(
        new ValidationError('Informe nome e sobrenome, só com letras.', undefined, 'name'),
      );
    }

    const phone = Phone.create(data.phone);
    if (!phone.ok) return err(new ValidationError(phone.error.message, undefined, 'phone'));

    const city = collapseSpaces(data.city);
    if (city.length < 2 || !PERSON_TEXT.test(city)) {
      return err(new ValidationError('Informe a cidade, só com letras.', undefined, 'city'));
    }

    return this.auth.updateProfile({ name, phone: phone.value.digits, city });
  }
}

/**
 * LGPD — right to erasure. Removes the account and ends the session; the API
 * anonymizes the history that must be kept (disposals already counted in reports).
 */
export class DeleteAccountUseCase implements UseCase<User | null, void> {
  constructor(private readonly auth: AuthGateway) {}

  execute(user: User | null): Promise<Result<void, AppError>> {
    if (!user) {
      return Promise.resolve(err(new UnauthenticatedError('Entre na sua conta para excluí-la.')));
    }
    return this.auth.deleteAccount();
  }
}
