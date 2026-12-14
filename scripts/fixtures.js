const tools = ['Cordless drill', 'Orbital sander', 'Circular saw', 'Impact driver', 'Jigsaw', 'Angle grinder'];
const customerNames = [
  'Aino Laine', 'Mika Salmi', 'Nora Berg', 'Elias Koski', 'Sara Niemi',
  'Olli Aaltonen', 'Maya Ek', 'Leo Mäki', 'Sofia Halla', 'Niko Kivi',
  'Jasmin Lehto', 'Emil Lind', 'Ada Ranta', 'Lauri Toivo', 'Riina Kallio',
  'Oona Salo', 'Alma Pihl', 'Ida Seppä', 'Noah Mäkelä', 'Lina Dahl',
  'Anton Niva', 'Ella Jokinen', 'Iris Heino', 'Noora Kare', 'Otto Silva',
];
const staffNames = { A: ['Emma Vuori', 'Joonas Keto'], B: ['Amira Lindholm', 'Kai Leino'] };

export const demoPassword = 'DemoRental-24';
export const fixtureTime = '2026-09-10T09:00:00.000Z';
export const customerId = (index) => `C-${String(index + 1).padStart(3, '0')}`;
export const customers = customerNames.map((name, index) => ({
  id: customerId(index), name, username: `customer${String(index + 1).padStart(2, '0')}`,
}));

export function branchStaff(branch) {
  return staffNames[branch].map((name, index) => ({
    id: `${branch}-S0${index + 1}`, name, username: `staff-${branch.toLowerCase()}${index + 1}`,
  }));
}

export function branchItems(branch) {
  const active = branch === 'A' ? 4 : 5;
  const open = branch === 'A' ? 8 : 10;
  return Array.from({ length: 30 }, (_, index) => {
    const name = tools[index % tools.length];
    const status = index < active ? 'reserved' : index < active + open ? 'rented' : 'available';
    return { id: `${branch}-${String(index + 1).padStart(3, '0')}`, name, status };
  });
}
