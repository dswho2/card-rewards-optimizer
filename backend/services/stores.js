// Merchants that some cards pay a special rate at. Each name is used as the reward's
// category in the card data, and only counts when the purchase names that merchant.
const STORES = {
  United: /\bunited\b(?! (states|way|health))/,
  Delta: /\bdelta\b(?! dental)/,
  Southwest: /\bsouthwest\b/,
  Marriott: /\b(marriott|sheraton|westin|ritz.carlton|courtyard|residence inn|st\.? regis)\b/,
  Hyatt: /\bhyatt\b/,
  'Choice Hotels': /\b(choice hotels?|comfort (inn|suites)|quality inn|sleep inn|cambria|clarion|econo ?lodge|rodeway|mainstay suites|woodspring|radisson|country inn)\b/,
  'Vacation rentals': /\b(airbnb|vrbo|vacation (rental|home)s?)\b/,
  Amazon: /\b(amazon|amzn|prime video)\b/,
  'Whole Foods': /\bwhole foods\b/,
  Instacart: /\binstacart\b/,
  'Online groceries': /\b(instacart|amazon fresh|online grocer(y|ies)|grocery delivery)\b/,
  'Phone plans': /\b((cell ?|mobile |wireless )?phone (plan|bill|service)|(mobile|wireless|cellular) (plan|bill|service)|verizon|at&t|t-?mobile)\b/,
  'Home improvement': /\b(home depot|lowe'?s|menards|ace hardware|hardware store|home improvement|furniture|garden cent(er|re))\b/,
  DoorDash: /\b(doordash|caviar)\b/,
  'Uber Eats': /\buber ?eats\b/,
  Rideshare: /\b(uber(?! ?eats)|lyft|rideshare|ride share)\b/,
  Lyft: /\blyft\b/,
  Disney: /\bdisney(land|world)?\b(?! ?(\+|plus))/,
  'Disney+': /\b(disney ?(\+|plus)|hulu|espn)/,
};

const findStores = (description) => {
  const text = description.toLowerCase();
  return Object.keys(STORES).filter((name) => STORES[name].test(text));
};

module.exports = { STORES, findStores };
