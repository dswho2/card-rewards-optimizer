// What points are worth. A rate such as 4x only says how many points a purchase earns;
// this turns points into money, so different cards can be compared.
//
// Default values are in cents per point: the lower of two published December 2026
// valuations (Upgraded Points and One Mile at a Time). Users can change every one.

const typical = (cpp) => ({ id: 'typical', label: 'Typical value', cpp });
const cash = (cpp) => ({ id: 'cash', label: 'Cash back', cpp });
const travel = (label, cpp) => ({ id: 'travel', label, cpp });
/** Points moved to a partner are worth what the partner's own points are worth. */
const transfer = (partner, ratio = 1, extra = {}) => ({ id: partner, partner, ratio, ...extra });

const PROGRAMS = {
  chase: {
    name: 'Chase Ultimate Rewards',
    kind: 'bank',
    options: [
      typical(1.7), cash(1), travel('Chase Travel', 1),
      // Since October 2026 only the Sapphire Reserve moves points to Hyatt one for one
      transfer('hyatt', 0.75, { betterWith: { card: /sapphire reserve/i, ratio: 1 } }),
      transfer('united'), transfer('southwest'), transfer('aeroplan'), transfer('flyingblue'),
      transfer('avios'), transfer('virgin'), transfer('jetblue'), transfer('marriott'),
      transfer('ihg'), transfer('wyndham'),
    ],
  },
  amex: {
    name: 'Amex Membership Rewards',
    kind: 'bank',
    options: [
      typical(1.7), cash(0.6), travel('Amex Travel flights', 1),
      transfer('delta'), transfer('aeroplan'), transfer('flyingblue'), transfer('avios'),
      transfer('virgin'), transfer('jetblue', 0.8), transfer('hilton', 2), transfer('marriott'),
      transfer('choice'),
    ],
  },
  capitalone: {
    name: 'Capital One miles',
    kind: 'bank',
    options: [
      typical(1.7), cash(0.5), travel('Travel purchases', 1),
      transfer('aeroplan'), transfer('flyingblue'), transfer('avios'), transfer('virgin'),
      transfer('jetblue', 0.6), transfer('wyndham'), transfer('choice'),
    ],
  },
  bofa: { name: 'Bank of America points', kind: 'bank', options: [typical(1)] },
  aeroplan: { name: 'Air Canada Aeroplan', kind: 'airline', options: [typical(1.4)] },
  avios: { name: 'British Airways Avios', kind: 'airline', options: [typical(1.2)] },
  delta: { name: 'Delta SkyMiles', kind: 'airline', options: [typical(1.1)] },
  flyingblue: { name: 'Air France-KLM Flying Blue', kind: 'airline', options: [typical(1.3)] },
  jetblue: { name: 'JetBlue TrueBlue', kind: 'airline', options: [typical(1.3)] },
  southwest: { name: 'Southwest Rapid Rewards', kind: 'airline', options: [typical(1.2)] },
  united: { name: 'United MileagePlus', kind: 'airline', options: [typical(1.2)] },
  virgin: { name: 'Virgin Atlantic Flying Club', kind: 'airline', options: [typical(1.1)] },
  choice: { name: 'Choice Privileges', kind: 'hotel', options: [typical(0.6)] },
  hilton: { name: 'Hilton Honors', kind: 'hotel', options: [typical(0.41)] },
  hyatt: { name: 'World of Hyatt', kind: 'hotel', options: [typical(1.4)] },
  ihg: { name: 'IHG One Rewards', kind: 'hotel', options: [typical(0.5)] },
  marriott: { name: 'Marriott Bonvoy', kind: 'hotel', options: [typical(0.7)] },
  wyndham: { name: 'Wyndham Rewards', kind: 'hotel', options: [typical(0.56)] },
};

// First match wins. Cards not listed earn cash back.
// `needs`: earns cash back, which becomes points only if you also hold one of these cards.
const CARD_PROGRAMS = [
  { card: /sapphire/i, program: 'chase' },
  { card: /chase freedom/i, program: 'chase', needs: /sapphire/i },
  { card: /united/i, program: 'united' },
  { card: /southwest/i, program: 'southwest' },
  { card: /hyatt/i, program: 'hyatt' },
  { card: /marriott/i, program: 'marriott' },
  { card: /delta/i, program: 'delta' },
  { card: /platinum card|american express (gold|green)/i, program: 'amex' },
  { card: /bank of america (travel|premium)/i, program: 'bofa' },
  { card: /venture|spark .*miles/i, program: 'capitalone' },
  { card: /savor|quicksilver|spark .*cash/i, program: 'capitalone', needs: /venture (x|rewards)|spark .*miles/i },
];

const PORTALS = { Chase: 'Chase Travel', 'American Express': 'Amex Travel', 'Capital One': 'Capital One Travel', 'Bank of America': 'BofA Travel Center' };
const CASH_CPP = 1;
const MAX_CPP = 20;

const findOption = (programId, optionId) =>
  PROGRAMS[programId]?.options.find((option) => option.id === optionId);

/**
 * Keeps only settings that make sense: `redeem` maps a program to one of its options,
 * `values` maps "program.option" to cents per point.
 */
function cleanSettings(input) {
  const redeem = {};
  const values = {};
  for (const [programId, optionId] of Object.entries(input?.redeem ?? {})) {
    if (Object.hasOwn(PROGRAMS, programId) && findOption(programId, optionId)) redeem[programId] = optionId;
  }
  for (const [key, value] of Object.entries(input?.values ?? {})) {
    const [programId, optionId] = key.split('.');
    const option = Object.hasOwn(PROGRAMS, programId) && findOption(programId, optionId);
    if (option && !option.partner && Number.isFinite(value) && value >= 0 && value <= MAX_CPP) {
      values[key] = value;
    }
  }
  return { redeem, values };
}

const round = (value) => Math.round(value * 1000) / 1000;

function optionValue(programId, option, settings, heldNames) {
  if (!option.partner) return settings.values[`${programId}.${option.id}`] ?? option.cpp;
  return round(transferRatio(option, heldNames) * optionValue(option.partner, findOption(option.partner, 'typical'), settings));
}

function transferRatio(option, heldNames = []) {
  const { betterWith } = option;
  return betterWith && heldNames.some((name) => betterWith.card.test(name)) ? betterWith.ratio : option.ratio;
}

/** What one point from this card is worth, given the other cards held with it. */
function valueCard(card, heldNames, settings) {
  const cashBack = { program: null, option: 'cash', label: 'Cash back', centsPerPoint: CASH_CPP };
  const entry = CARD_PROGRAMS.find(({ card: pattern }) => pattern.test(card.name));
  if (!entry) return cashBack;
  if (entry.needs && !heldNames.some((name) => entry.needs.test(name))) return cashBack;

  const option = findOption(entry.program, settings.redeem[entry.program] ?? 'typical');
  const centsPerPoint = optionValue(entry.program, option, settings, heldNames);
  // Nobody would convert cash back into something worth less
  if (entry.needs && centsPerPoint < CASH_CPP) return cashBack;

  return { program: entry.program, option: option.id, label: optionLabel(option), centsPerPoint };
}

const optionLabel = (option) => (option.partner ? PROGRAMS[option.partner].name : option.label);

/** Every program with its options valued, for the settings page. */
function describePrograms(settings, heldNames) {
  return Object.entries(PROGRAMS).map(([id, program]) => ({
    id,
    name: program.name,
    kind: program.kind,
    selected: settings.redeem[id] ?? 'typical',
    options: program.options.map((option) => ({
      id: option.id,
      label: optionLabel(option),
      partner: option.partner ?? null,
      ratio: option.partner ? transferRatio(option, heldNames) : null,
      defaultCents: option.cpp ?? null,
      centsPerPoint: optionValue(id, option, settings, heldNames),
    })),
  }));
}

const portalName = (issuer) => PORTALS[issuer] ?? 'the card’s travel site';

module.exports = { cleanSettings, valueCard, describePrograms, portalName };
