import { formatCnpj, formatCpf, formatPhone, onlyDigits } from './masks';

describe('masks', () => {
  it('formats a mobile phone and keeps the digits separate', () => {
    expect(formatPhone('33984116107')).toBe('(33) 9 8411-6107');
    expect(onlyDigits('(33) 9 8411-6107')).toBe('33984116107');
  });

  it('formats a landline phone', () => {
    expect(formatPhone('3333311234')).toBe('(33) 3331-1234');
  });

  it('formats a phone while it is being typed', () => {
    expect(formatPhone('')).toBe('');
    expect(formatPhone('3')).toBe('(3');
    expect(formatPhone('33')).toBe('(33');
    expect(formatPhone('339')).toBe('(33) 9');
    expect(formatPhone('3398')).toBe('(33) 9 8');
    expect(formatPhone('3398411')).toBe('(33) 9 8411');
    expect(formatPhone('33984116')).toBe('(33) 9 8411-6');
    expect(formatPhone('333331')).toBe('(33) 3331');
    expect(formatPhone('3333311')).toBe('(33) 3331-1');
  });

  it('drops digits beyond the phone length', () => {
    expect(formatPhone('339841161079999')).toBe('(33) 9 8411-6107');
  });

  it('formats a CPF', () => {
    expect(formatCpf('08739652645')).toBe('087.396.526-45');
    expect(formatCpf('0873')).toBe('087.3');
    expect(onlyDigits('087.396.526-45')).toBe('08739652645');
  });

  it('formats a CNPJ', () => {
    expect(formatCnpj('21912269000197')).toBe('21.912.269/0001-97');
    expect(formatCnpj('219122690')).toBe('21.912.269/0');
    expect(onlyDigits('21.912.269/0001-97')).toBe('21912269000197');
  });
});
