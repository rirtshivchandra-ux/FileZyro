import type { SeoContentPage } from './seo-content.component';
import { BUSINESS_SEO_PAGES } from './utility-seo-business';
import { DATA_SEO_PAGES } from './utility-seo-data';

const FORMATS = 'How it works';
const PRIVACY_NOTE = 'Runs entirely in your browser. Nothing you enter is uploaded, logged or stored.';

/** Guide content for the browser-only utility tools, keyed by route path. */
const CORE_PAGES: Record<string, SeoContentPage> = {
  '/qr-code-generator': {
    heading: 'Create a QR code for any link, text or Wi-Fi network',
    intro: 'Type a URL or any text and the QR code updates as you type. Choose the size, colours and error-correction level, then download the result as a PNG for documents and screens or as an SVG that stays sharp at any print size.',
    steps: ['Enter a link or text, or switch to Wi-Fi and fill in the network name, password and security type.', 'Pick a size and error-correction level. Higher correction survives more damage but makes the code denser.', 'Check the preview, scan it with your phone, then download the PNG or SVG.'],
    formats: 'Output is PNG (256 to 2048 px) or scalable SVG. Dark codes on a light background scan most reliably; the tool warns you when the contrast is too low.',
    formatsHeading: 'Output formats',
    useCases: 'Link posters and flyers to a website, share guest Wi-Fi without spelling out the password, add a link to a business card, or print a code on packaging.',
    privacy: PRIVACY_NOTE + ' The code is generated on your device, and a QR code does not expire or depend on FileZyro.',
    privacyHeading: 'Privacy',
    faqs: [
      { question: 'Does the QR code expire?', answer: 'No. The code simply encodes the text you entered. It works for as long as the link or information it points to stays valid.' },
      { question: 'Which error-correction level should I choose?', answer: 'Medium (15%) suits most uses. Choose High (30%) if the code will be printed on rough surfaces or partly covered by a logo.' },
      { question: 'Why will my code not scan?', answer: 'The most common causes are low contrast, an inverted (light on dark) colour scheme, a printout that is too small, or too much text. Shorten the content or enlarge the print.' },
    ],
    related: [
      { label: 'Generate a strong password', path: '/password-generator' },
      { label: 'Pick and convert colours', path: '/color-picker' },
      { label: 'Resize an image', path: '/image-resizer' },
    ],
  },
  '/word-counter': {
    heading: 'Count words, characters and reading time instantly',
    intro: 'Paste or type your text to see live counts of words, characters with and without spaces, sentences, paragraphs and lines. It also estimates reading and speaking time and lists your most-used keywords, which helps with essays, social posts, meta descriptions and speeches.',
    steps: ['Type or paste your text into the box.', 'Read the live counts and time estimates on the right.', 'Copy the statistics or clear the box to start again.'],
    formats: 'Words are runs of letters or digits, including contractions such as "don\'t" and hyphenated words. Reading time assumes about 238 words per minute and speaking time about 130 words per minute.',
    formatsHeading: 'How the counts work',
    useCases: 'Stay within an essay or assignment limit, fit a tweet or meta description, time a presentation, or check how long an article takes to read.',
    privacy: PRIVACY_NOTE,
    privacyHeading: 'Privacy',
    faqs: [
      { question: 'Does it count spaces as characters?', answer: 'Both numbers are shown: "Characters" includes spaces and line breaks, and "Without spaces" excludes all whitespace.' },
      { question: 'How is reading time calculated?', answer: 'By dividing the word count by an average adult reading speed of 238 words per minute. Your own speed may differ.' },
      { question: 'Does it work for languages other than English?', answer: 'Yes, for languages that separate words with spaces. Characters are counted as visible symbols, so emoji and accented letters count once.' },
    ],
    related: [
      { label: 'Change text case', path: '/text-case-converter' },
      { label: 'Calculate a percentage', path: '/percentage-calculator' },
      { label: 'Generate a QR code', path: '/qr-code-generator' },
    ],
  },
  '/age-calculator': {
    heading: 'Calculate exact age in years, months and days',
    intro: 'Enter a date of birth to get the exact age in years, months and days, plus the total months, weeks, days and hours lived. Leave the "age at" date blank to use today, or enter another date to find the age on a specific day, such as a form cut-off date.',
    steps: ['Choose the date of birth.', 'Optionally set an "age at" date; leave it blank for today.', 'Read the exact age, totals and the number of days until the next birthday.'],
    formats: 'Months are counted as whole calendar months. When the birth day does not exist in a month (for example 31 January plus one month), the last day of that month is used. People born on 29 February celebrate on 28 February in non-leap years in this calculator.',
    formatsHeading: 'How age is calculated',
    useCases: 'Check eligibility for an exam, job or scheme that sets an age limit on a given date, work out a child\'s age in months, or count down to the next birthday.',
    privacy: PRIVACY_NOTE + ' Your date of birth never leaves your device.',
    privacyHeading: 'Privacy',
    faqs: [
      { question: 'Can I find my age on a past or future date?', answer: 'Yes. Set the "age at" date to any date on or after the date of birth, for example the closing date of an application.' },
      { question: 'How are leap years handled?', answer: 'The calculation uses real calendar dates, so leap years and different month lengths are accounted for exactly.' },
      { question: 'Is this accepted for official eligibility checks?', answer: 'It is a convenient calculation tool, not an official document. Always confirm the rule and cut-off date with the organisation that sets the limit.' },
    ],
    related: [
      { label: 'Days between two dates', path: '/date-difference-calculator' },
      { label: 'Time calculator', path: '/time-calculator' },
      { label: 'Percentage calculator', path: '/percentage-calculator' },
    ],
  },
  '/percentage-calculator': {
    heading: 'Solve any percentage problem in one place',
    intro: 'Pick the question you want answered, type two numbers and see the result straight away with the formula used. It covers percent of a number, what percent one number is of another, percentage change, increase, decrease and reverse percentages.',
    steps: ['Choose the type of percentage question from the list.', 'Enter the two values. The labels change to match the question.', 'Read the result and the formula, then copy the answer if you need it.'],
    formats: 'Results are rounded only for display, using up to 10 decimal places, and floating-point noise such as 0.30000000000000004 is cleaned up. Percentage change uses the absolute value of the old number as the base.',
    formatsHeading: 'How it works',
    useCases: 'Work out discounts and tax, marks and grades, price rises, growth between two figures, or the original price before a percentage was added.',
    privacy: PRIVACY_NOTE,
    privacyHeading: 'Privacy',
    faqs: [
      { question: 'How do I calculate percentage change?', answer: 'Choose "% change from X to Y", enter the old value as X and the new value as Y. The result is (Y − X) ÷ |X| × 100; a negative result is a decrease.' },
      { question: 'How do I find the original number before a percentage?', answer: 'Use "X is Y% of what number?". For example, if 30 is 15% of a number, the number is 200.' },
      { question: 'Why is the second value not allowed to be zero?', answer: 'Some questions divide by it, and division by zero has no answer. The tool shows a message instead of an incorrect result.' },
    ],
    related: [
      { label: 'Age calculator', path: '/age-calculator' },
      { label: 'Unit converter', path: '/unit-converter' },
      { label: 'Word counter', path: '/word-counter' },
    ],
  },
  '/unit-converter': {
    heading: 'Convert between common units accurately',
    intro: 'Convert length, weight, temperature, area, volume, speed, time and digital storage. Type a value, choose the units and see the result immediately, along with a table showing the same value in every unit in that category.',
    steps: ['Choose a measurement type such as Length or Temperature.', 'Enter a value and pick the "from" and "to" units; use the swap button to reverse them.', 'Read the result or copy it. The table below lists every unit at once.'],
    formats: 'Conversions use exact international definitions (for example 1 inch = 25.4 mm and 1 lb = 0.45359237 kg). US customary units are used for volume. Digital storage lists both decimal (KB, MB, GB) and binary (KiB, MiB, GiB) units.',
    formatsHeading: 'Units and accuracy',
    useCases: 'Convert cm to inches for a form, kg to pounds for travel, °C to °F for recipes, km/h to mph for driving, or GB to MB for storage.',
    privacy: PRIVACY_NOTE,
    privacyHeading: 'Privacy',
    faqs: [
      { question: 'What is the difference between MB and MiB?', answer: 'A megabyte (MB) is 1,000,000 bytes; a mebibyte (MiB) is 1,048,576 bytes. Operating systems often show MiB but label it MB, which is why sizes can look different.' },
      { question: 'Are US and UK gallons the same?', answer: 'No. This tool uses the US gallon (3.785 litres). The UK imperial gallon is larger, about 4.546 litres, and is not included.' },
      { question: 'How are temperatures converted?', answer: 'Temperatures use the standard formulas rather than a single multiplier. Values below absolute zero are rejected.' },
    ],
    related: [
      { label: 'Resize an image in centimetres', path: '/resize-image-in-cm' },
      { label: 'Percentage calculator', path: '/percentage-calculator' },
      { label: 'Time calculator', path: '/time-calculator' },
    ],
  },
  '/date-difference-calculator': {
    heading: 'Find the exact time between two dates',
    intro: 'Choose a start and end date to see the difference in years, months and days, the total number of days and weeks, and how many of those days are weekdays or weekend days. You can include the end date in the count, which is useful for inclusive ranges such as leave or bookings.',
    steps: ['Pick the start date and the end date. If they are in the wrong order the tool swaps them for you.', 'Tick "Include the end date" if the last day should be counted.', 'Read the calendar difference, total days, weeks and business days.'],
    formats: 'Business days are Monday to Friday. Public holidays differ by country and region, so they are not excluded; subtract them yourself if you need a working-day figure.',
    formatsHeading: 'How it works',
    useCases: 'Count the days of a notice period, project or leave, work out how long ago something happened, or find how many working days remain before a deadline.',
    privacy: PRIVACY_NOTE,
    privacyHeading: 'Privacy',
    faqs: [
      { question: 'Should the end date be included?', answer: 'It depends on the rule. Counting from 1 January to 3 January gives 2 days, or 3 days if both end dates count. Tick the option to match your rule.' },
      { question: 'Does it exclude public holidays?', answer: 'No. It counts weekdays only, because holiday calendars vary. Subtract known holidays from the business-day total.' },
      { question: 'Can the start date be later than the end date?', answer: 'Yes. The tool swaps them and tells you it did, so the result is always positive.' },
    ],
    related: [
      { label: 'Age calculator', path: '/age-calculator' },
      { label: 'Time calculator', path: '/time-calculator' },
      { label: 'Unit converter', path: '/unit-converter' },
    ],
  },
  '/time-calculator': {
    heading: 'Add, subtract and compare times',
    intro: 'Three calculators in one: add or subtract two durations in days, hours, minutes and seconds; move a clock time forwards or backwards by a duration; or find the elapsed time between two clock times, including overnight shifts.',
    steps: ['Choose the type of calculation.', 'Enter durations as whole numbers (leave unused fields blank) or pick clock times.', 'Read the result, which also shows the total in decimal hours.'],
    formats: 'Clock times use the 24-hour format. When the end time is earlier than the start time the tool assumes the end is on the next day, which suits night shifts. Results can include a day offset when a calculation crosses midnight.',
    formatsHeading: 'How it works',
    useCases: 'Total up hours worked, add travel time to a departure, work out how long a shift or recording lasted, or convert a duration into decimal hours for billing.',
    privacy: PRIVACY_NOTE,
    privacyHeading: 'Privacy',
    faqs: [
      { question: 'How do I convert hours and minutes to decimal hours?', answer: 'Use the decimal figure shown under the result. For example 7 hours 30 minutes equals 7.5 hours.' },
      { question: 'What happens when a calculation passes midnight?', answer: 'The clock result wraps around to the next day and the tool tells you how many days later or earlier it is.' },
      { question: 'Can I get a negative result?', answer: 'When you subtract a longer duration from a shorter one, the result is shown with a minus sign.' },
    ],
    related: [
      { label: 'Date difference calculator', path: '/date-difference-calculator' },
      { label: 'Age calculator', path: '/age-calculator' },
      { label: 'Unit converter', path: '/unit-converter' },
    ],
  },
  '/text-case-converter': {
    heading: 'Change text case in one click',
    intro: 'Paste your text and switch between UPPERCASE, lowercase, Title Case, Sentence case and the programming styles camelCase, PascalCase, snake_case, kebab-case and CONSTANT_CASE. Copy the result or download it as a text file.',
    steps: ['Type or paste your text.', 'Choose a case. The result updates instantly.', 'Copy the converted text or download it as a .txt file.'],
    formats: 'Title Case capitalises the first letter of every word and lowercases the rest, so apply any style-guide exceptions (such as small words) by hand. The programming styles split on spaces, punctuation and existing capital letters, so "helloWorld" becomes "hello_world" in snake_case.',
    formatsHeading: 'Available cases',
    useCases: 'Fix text typed with caps lock on, format headings and titles, tidy a list of names, or rename variables, file names and URL slugs.',
    privacy: PRIVACY_NOTE,
    privacyHeading: 'Privacy',
    faqs: [
      { question: 'What is the difference between Title Case and Sentence case?', answer: 'Title Case capitalises every word. Sentence case capitalises only the first word of each sentence, like normal prose.' },
      { question: 'When should I use snake_case or kebab-case?', answer: 'snake_case is common for variables and database columns; kebab-case is common for URLs and CSS class names.' },
      { question: 'Does it keep my line breaks?', answer: 'Yes for the standard text cases. The programming cases join everything into a single identifier by design.' },
    ],
    related: [
      { label: 'Word and character counter', path: '/word-counter' },
      { label: 'Generate a QR code', path: '/qr-code-generator' },
      { label: 'Password generator', path: '/password-generator' },
    ],
  },
  '/password-generator': {
    heading: 'Generate strong random passwords securely',
    intro: 'Create unpredictable passwords from 4 to 128 characters. Choose which character types to include, avoid look-alike characters, and see an entropy-based strength estimate. Every password is generated on your device with the browser\'s cryptographically secure random number generator.',
    steps: ['Set the length and tick the character types you want.', 'Press "Generate new", or generate ten at once to pick one.', 'Copy the password straight into your password manager.'],
    formats: 'Each selected character type is guaranteed to appear at least once, and the rest of the characters are drawn uniformly at random with rejection sampling to avoid bias. Strength is estimated as length × log2(pool size) bits; 60 bits or more is strong and 100 or more is very strong.',
    formatsHeading: 'How passwords are made',
    useCases: 'Create a unique password for each account, set a temporary password, or generate a long secret for a Wi-Fi network or app.',
    privacy: 'Passwords are created locally and are never sent to a server, logged or stored. Nothing is saved when you leave the page. Save your password in a password manager before you close it.',
    privacyHeading: 'Privacy and security',
    faqs: [
      { question: 'How long should a password be?', answer: 'At least 14 characters for ordinary accounts, and 20 or more for important ones such as email, banking and your password manager. Length matters more than complexity.' },
      { question: 'Is it safe to generate passwords in a browser?', answer: 'Yes, when it uses crypto.getRandomValues as this tool does. The password is created on your device and is not transmitted.' },
      { question: 'Why avoid look-alike characters?', answer: 'Characters such as I, l, 1, O and 0 are easy to confuse when you have to read a password aloud or type it by hand.' },
    ],
    related: [
      { label: 'Generate a QR code', path: '/qr-code-generator' },
      { label: 'Change text case', path: '/text-case-converter' },
      { label: 'Color picker', path: '/color-picker' },
    ],
  },
  '/color-picker': {
    heading: 'Pick a colour and copy HEX, RGB, HSL and CMYK',
    intro: 'Choose a colour with the picker, type a HEX code, or adjust the RGB channels and see the same colour in HEX, RGB, HSL and CMYK. Explore lighter and darker shades and colour harmonies, and check the WCAG contrast ratio against white and black to see whether the colour is readable as text.',
    steps: ['Pick a colour, type a HEX value or set the RGB numbers. In browsers that support it, use the eyedropper to sample any colour on your screen.', 'Copy the format you need with one click.', 'Use the shades, harmonies and contrast results to choose a palette.'],
    formats: 'HEX accepts 3 or 6 digits with or without the # sign. CMYK values are a simple screen-based conversion and will differ from a printer\'s colour profile. Contrast uses the WCAG 2.x formula: 4.5:1 is needed for normal text at level AA and 7:1 for AAA.',
    formatsHeading: 'Colour formats',
    useCases: 'Match a brand colour in CSS, convert a HEX code to RGB or HSL, build a colour scheme, or check that text is accessible on a coloured background.',
    privacy: PRIVACY_NOTE + ' The eyedropper only reads the single pixel you click.',
    privacyHeading: 'Privacy',
    faqs: [
      { question: 'How do I convert HEX to RGB?', answer: 'Enter the HEX code and read the RGB row. Each pair of hex digits is one channel, so #4F46E5 is rgb(79, 70, 229).' },
      { question: 'Why does the eyedropper button not appear?', answer: 'The EyeDropper feature is only available in some browsers, such as recent Chrome and Edge. The picker and all other tools work everywhere.' },
      { question: 'What contrast ratio do I need?', answer: 'WCAG AA asks for at least 4.5:1 for normal text and 3:1 for large text. AAA asks for 7:1 for normal text.' },
    ],
    related: [
      { label: 'Generate a QR code', path: '/qr-code-generator' },
      { label: 'Crop and edit an image', path: '/crop-image' },
      { label: 'Convert an image format', path: '/convert-image' },
    ],
  },
};

export const UTILITY_SEO_PAGES: Record<string, SeoContentPage> = { ...CORE_PAGES, ...BUSINESS_SEO_PAGES, ...DATA_SEO_PAGES };
