// RUT chileno: formato 12.345.678-5 y dígito verificador (módulo 11).

/** Solo números y K, en mayúscula. */
export function limpiarRut(valor: string): string {
  return valor.replace(/[^0-9kK]/g, "").toUpperCase();
}

/** Formatea mientras se escribe: "123456785" → "12.345.678-5". */
export function formatearRut(valor: string): string {
  // La K solo puede ir al final, como dígito verificador.
  const limpio = limpiarRut(valor).replace(/K(?=.)/g, "").slice(0, 9);
  if (limpio.length < 2) return limpio;
  const cuerpo = limpio.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${cuerpo}-${limpio.slice(-1)}`;
}

/** Dígito verificador que corresponde al número del RUT. */
export function digitoVerificador(cuerpo: string): string {
  let suma = 0;
  let factor = 2;
  for (let i = cuerpo.length - 1; i >= 0; i--) {
    suma += Number(cuerpo[i]) * factor;
    factor = factor === 7 ? 2 : factor + 1;
  }
  const resto = 11 - (suma % 11);
  return resto === 11 ? "0" : resto === 10 ? "K" : String(resto);
}

/** true si el RUT tiene 7 u 8 dígitos y su dígito verificador es correcto. */
export function rutValido(valor: string): boolean {
  const limpio = limpiarRut(valor);
  if (!/^\d{7,8}[0-9K]$/.test(limpio)) return false;
  return digitoVerificador(limpio.slice(0, -1)) === limpio.slice(-1);
}
