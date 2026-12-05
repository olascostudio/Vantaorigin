// The banks we can send to, in one place.
//
// This list was written out twice before, once on the creator's screen
// and once on the printer's, in different orders with different defaults
// and one of them missing Opay. Two lists of the same thing is one list
// and a bug waiting.
//
// Names only. Every transfer needs a bank code as well, and those are the
// payment provider's: Paystack and Flutterwave each publish a bank-list
// endpoint and the codes move when banks merge or get licensed. Guessing
// them here would put a wrong code in front of somebody's money, so the
// field stays empty until the API fills it from the provider.

export const BANKS = [
  "Access Bank",
  "Citibank Nigeria",
  "Ecobank Nigeria",
  "Fidelity Bank",
  "First Bank of Nigeria",
  "First City Monument Bank",
  "Globus Bank",
  "Guaranty Trust Bank",
  "Heritage Bank",
  "Keystone Bank",
  "Kuda",
  "Moniepoint",
  "Opay",
  "PalmPay",
  "Polaris Bank",
  "Providus Bank",
  "Stanbic IBTC Bank",
  "Standard Chartered",
  "Sterling Bank",
  "SunTrust Bank",
  "Titan Trust Bank",
  "Union Bank of Nigeria",
  "United Bank for Africa",
  "Unity Bank",
  "Wema Bank",
  "Zenith Bank",
];

// A Nigerian NUBAN is ten digits. Nothing else is worth sending.
export const ACCOUNT_DIGITS = 10;

// A national identification number is eleven.
export const NIN_DIGITS = 11;

export const digitsOnly = (value) => String(value ?? "").replace(/\D/g, "");
