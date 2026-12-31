// What points are worth. A rate such as 4x only says how many points a purchase earns;
// this turns points into money, so different cards can be compared.
//
// Airline and hotel values are in cents per point: the lower of two published December 2026
// valuations (Upgraded Points and One Mile at a Time; The Points Guy for ANA). Bank points
// have no value of their own. By default they are worth what they fetch without transferring
// them: 1 cent, as cash back at Chase and Wells Fargo and on travel at Amex and Capital One, whose cash back
// pays less. Picking a transfer partner changes that. Users can change every one.

/** The most valuable option in the program's list. */
const best = { id: 'best', label: 'Best value' };
/** Whatever the user types. Starts at the default value. */
const custom = { id: 'custom', label: 'Your own value' };
const typical = (cpp) => ({ id: 'typical', label: 'Typical value', cpp });
const cash = (cpp) => ({ id: 'cash', label: 'Cash back', cpp });
const travel = (label, cpp) => ({ id: 'travel', label, cpp });
/** Points moved to a partner are worth what the partner's own points are worth. */
const transfer = (partner, ratio = 1, extra = {}) => ({ id: partner, partner, ratio, ...extra });

// The first option of each program is its default.
const PROGRAMS = {
  chase: {
    name: 'Chase Ultimate Rewards',
    kind: 'bank',
    options: [
      cash(1), travel('Chase Travel', 1), best, custom,
      // Since October 2026 only the Sapphire Reserve moves points to Hyatt one for one
      transfer('hyatt', 0.75, { betterWith: { card: /sapphire reserve/i, ratio: 1 } }),
      transfer('united'), transfer('southwest'), transfer('aeroplan'), transfer('flyingblue'),
      transfer('avios'), transfer('virgin'), transfer('jetblue'), transfer('singapore'),
      transfer('marriott'), transfer('ihg'), transfer('wyndham'),
    ],
  },
  amex: {
    name: 'Amex Membership Rewards',
    kind: 'bank',
    options: [
      travel('Amex Travel flights', 1), cash(0.6), best, custom,
      transfer('delta'), transfer('aeroplan'), transfer('flyingblue'), transfer('avios'),
      transfer('virgin'), transfer('jetblue', 0.8), transfer('ana'), transfer('singapore'),
      transfer('avianca'), transfer('cathay', 0.8), transfer('emirates', 0.8),
      transfer('hilton', 2), transfer('marriott'), transfer('choice'),
    ],
  },
  capitalone: {
    name: 'Capital One miles',
    kind: 'bank',
    options: [
      travel('Travel purchases', 1), cash(0.5), best, custom,
      transfer('aeroplan'), transfer('flyingblue'), transfer('avios'), transfer('virgin'),
      transfer('jetblue', 0.6), transfer('singapore'), transfer('avianca'), transfer('turkish'),
      transfer('emirates', 0.75), transfer('wyndham'), transfer('choice'),
    ],
  },
  wellsfargo: {
    name: 'Wells Fargo Rewards',
    kind: 'bank',
    options: [
      cash(1), best, custom,
      transfer('flyingblue'), transfer('avios'), transfer('virgin'), transfer('jetblue'),
      transfer('avianca'), transfer('cathay'), transfer('choice', 2), transfer('wyndham', 2),
    ],
  },
  bofa: { name: 'Bank of America points', kind: 'bank', options: [typical(1)] },
  aeroplan: { name: 'Air Canada Aeroplan', kind: 'airline', options: [typical(1.4)] },
  ana: { name: 'ANA Mileage Club', kind: 'airline', options: [typical(1.3)] },
  avianca: { name: 'Avianca LifeMiles', kind: 'airline', options: [typical(1.3)] },
  cathay: { name: 'Cathay Pacific Asia Miles', kind: 'airline', options: [typical(1.2)] },
  emirates: { name: 'Emirates Skywards', kind: 'airline', options: [typical(1.2)] },
  singapore: { name: 'Singapore KrisFlyer', kind: 'airline', options: [typical(1.3)] },
  turkish: { name: 'Turkish Miles&Smiles', kind: 'airline', options: [typical(1.2)] },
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
  { card: /chase freedom/i, program: 'chase', needs: /sapphire/i, needsName: 'a Sapphire card' },
  { card: /united/i, program: 'united' },
  { card: /southwest/i, program: 'southwest' },
  { card: /hyatt/i, program: 'hyatt' },
  { card: /marriott/i, program: 'marriott' },
  { card: /delta/i, program: 'delta' },
  { card: /platinum card|american express (gold|green)/i, program: 'amex' },
  { card: /bank of america (travel|premium)/i, program: 'bofa' },
  { card: /choice privileges/i, program: 'choice' },
  { card: /autograph/i, program: 'wellsfargo' },
  { card: /active cash|signify/i, program: 'wellsfargo', needs: /autograph/i, needsName: 'an Autograph card' },
  { card: /venture|spark .*miles/i, program: 'capitalone' },
  { card: /savor|quicksilver|spark .*cash/i, program: 'capitalone', needs: /venture|spark .*miles/i, needsName: 'a Venture, VentureOne or Spark Miles card' },
];

const PORTALS = { Chase: 'Chase Travel', 'American Express': 'Amex Travel', 'Capital One': 'Capital One Travel', 'Bank of America': 'BofA Travel Center' };
const CASH_CPP = 1;
const MAX_CPP = 20;
const MAX_CARDS = 200;

const findOption = (programId, optionId) =>
  PROGRAMS[programId]?.options.find((option) => option.id === optionId);

const defaultOption = (programId) => PROGRAMS[programId].options[0].id;

const isCents = (value) => Number.isFinite(value) && value >= 0 && value <= MAX_CPP;

/**
 * Keeps only settings that make sense: `redeem` maps a program to one of its options,
 * `values` maps "program.option" to cents per point, and `cards` maps a card's id to its own
 * `{ option, cents }`, which wins over its program's. `cents` goes with the "custom" option.
 */
function cleanSettings(input) {
  const redeem = {};
  const values = {};
  const cards = {};
  for (const [programId, optionId] of Object.entries(input?.redeem ?? {})) {
    if (Object.hasOwn(PROGRAMS, programId) && findOption(programId, optionId)) redeem[programId] = optionId;
  }
  for (const [key, value] of Object.entries(input?.values ?? {})) {
    const [programId, optionId] = key.split('.');
    const option = Object.hasOwn(PROGRAMS, programId) && findOption(programId, optionId);
    if (option && !option.partner && option.id !== 'best' && isCents(value)) {
      values[key] = value;
    }
  }
  for (const [cardId, choice] of Object.entries(input?.cards ?? {}).slice(0, MAX_CARDS)) {
    const { option, cents } = choice ?? {};
    if (option === 'custom' ? isCents(cents) : typeof option === 'string') {
      cards[cardId] = option === 'custom' ? { option, cents } : { option };
    }
  }
  return { redeem, values, cards };
}

const round = (value) => Math.round(value * 1000) / 1000;

function optionValue(programId, option, settings, heldNames) {
  if (option.id === 'best') return bestOption(programId, settings, heldNames).cents;
  if (option.id === 'custom') {
    return settings.values[`${programId}.custom`] ?? optionValue(programId, PROGRAMS[programId].options[0], settings, heldNames);
  }
  if (!option.partner) return settings.values[`${programId}.${option.id}`] ?? option.cpp;
  return round(transferRatio(option, heldNames) * optionValue(option.partner, findOption(option.partner, 'typical'), settings));
}

/** The most valuable real use of a program's points. Ties go to the one listed first. */
function bestOption(programId, settings, heldNames) {
  return PROGRAMS[programId].options
    .filter((option) => option.id !== 'best' && option.id !== 'custom')
    .map((option) => ({ option, cents: optionValue(programId, option, settings, heldNames) }))
    .reduce((top, next) => (next.cents > top.cents ? next : top));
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
  if (entry.needs && !heldNames.some((name) => entry.needs.test(name))) {
    return { ...cashBack, pointsWith: entry.needsName };
  }

  const own = Object.hasOwn(settings.cards, card.id) ? settings.cards[card.id] : null;
  if (own?.option === 'custom') {
    return { program: entry.program, option: 'custom', label: custom.label, centsPerPoint: own.cents };
  }
  const ownOption = own && findOption(entry.program, own.option);
  const option = ownOption ?? findOption(entry.program, settings.redeem[entry.program] ?? defaultOption(entry.program));
  const centsPerPoint = optionValue(entry.program, option, settings, heldNames);
  // Nobody would convert cash back into something worth less
  if (!ownOption && entry.needs && centsPerPoint < CASH_CPP) return cashBack;

  return { program: entry.program, option: option.id, label: optionLabel(entry.program, option, settings, heldNames), centsPerPoint };
}

function optionLabel(programId, option, settings, heldNames) {
  if (option.partner) return PROGRAMS[option.partner].name;
  if (option.id !== 'best') return option.label;
  const { option: top } = bestOption(programId, settings, heldNames);
  return `Best value (${optionLabel(programId, top, settings, heldNames)})`;
}

/** Every program with its options valued, for the settings page. */
function describePrograms(settings, heldNames) {
  return Object.entries(PROGRAMS).map(([id, program]) => ({
    id,
    name: program.name,
    kind: program.kind,
    selected: settings.redeem[id] ?? defaultOption(id),
    options: program.options.map((option) => ({
      id: option.id,
      label: optionLabel(id, option, settings, heldNames),
      partner: option.partner ?? null,
      ratio: option.partner ? transferRatio(option, heldNames) : null,
      defaultCents: option.cpp ?? null,
      centsPerPoint: optionValue(id, option, settings, heldNames),
    })),
  }));
}

const portalName = (issuer) => PORTALS[issuer] ?? 'the card’s travel site';

module.exports = { cleanSettings, valueCard, describePrograms, portalName };
