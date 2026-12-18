export function buildWhatsAppUrl(phoneNumber: string, message: string): string {
  const digits = phoneNumber.replace(/\D/g, '');
  const internationalNumber = digits.startsWith('880')
    ? digits
    : digits.startsWith('0')
      ? `88${digits}`
      : digits;

  return `https://wa.me/${internationalNumber}?text=${encodeURIComponent(message)}`;
}
