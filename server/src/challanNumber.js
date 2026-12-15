// The persisted challan_number remains the unique financial-year identifier.
export function displayChallanNumber(record) {
 if (!record?.challan_number) return '';
 const serial = record.serial_number ?? record.challan_number.split('/').at(-1);
 const n = Number(serial);
 return Number.isSafeInteger(n) && n > 0 ? String(n).padStart(2, '0') : String(record.challan_number);
}
