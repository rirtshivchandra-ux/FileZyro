import type { SeoContentPage } from './seo-content.component';

/** SEO guide content for the JSON / Excel data tools. */
export const DATA_SEO_PAGES: Record<string, SeoContentPage> = {
  '/json-to-excel': {
    heading: 'Convert JSON to Excel (XLSX) or CSV in your browser',
    intro:
      'Paste JSON or drop a .json file and get a clean spreadsheet in seconds. Nested objects are flattened to dot-notation columns, arrays can be kept as JSON or expanded, and you choose which columns to export, what to call them and in what order.',
    steps: [
      'Paste your JSON or upload a .json file. Use Format or Minify to tidy it, or load the sample.',
      'Check the preview table, then rename, reorder or exclude columns.',
      'Download the result as an Excel .xlsx file or as CSV.',
    ],
    formats:
      'Input: a JSON array of objects, a single object, an array of arrays or an object that wraps the array (for example {"data": [...]}). Output: .xlsx with one worksheet, or CSV with a comma, semicolon, tab or pipe delimiter. Up to 10 MB of JSON and 200,000 rows.',
    formatsHeading: 'Supported input and output',
    useCases:
      'Turn an API response into a spreadsheet for analysis, share a data export with a non-technical colleague, or prepare a JSON feed for import into Excel or Google Sheets.',
    privacy:
      'Your JSON is converted in your browser and is never uploaded. Cells that start with = + - or @ are protected in CSV exports so spreadsheet apps cannot run them as formulas. Numbers larger than 9,007,199,254,740,991 lose precision because JavaScript stores them as floating point.',
    privacyHeading: 'Privacy and safety',
    faqs: [
      {
        question: 'How are nested objects handled?',
        answer:
          'Nested objects become separate columns named with dot notation, for example address.city. Arrays can be kept as JSON text in one cell or expanded into columns such as tags.0 and tags.1.',
      },
      {
        question: 'Is my data uploaded to a server?',
        answer:
          'No. Parsing, flattening and the Excel file are all created inside your browser, so your data stays on your device.',
      },
      {
        question: 'Why does my JSON show an error?',
        answer:
          'The message names the line and column where the JSON stops being valid, such as a missing comma, a trailing comma or an unquoted key. Fix that spot and the preview updates.',
      },
    ],
    related: [
      { label: 'Excel to JSON converter', path: '/excel-to-json' },
      { label: 'JSON to table viewer', path: '/json-to-table' },
      { label: 'CSV to JSON converter', path: '/csv-to-json' },
    ],
  },
  '/excel-to-json': {
    heading: 'Convert Excel and CSV files to JSON in your browser',
    intro:
      'Drop an .xlsx, .xls or .csv file and get JSON immediately. Choose which sheets to convert, set the header row, rename or exclude properties and decide how empty cells are written. Leading zeros, text, numbers, booleans and dates are preserved.',
    steps: [
      'Drop a spreadsheet or choose a file. The name, size, sheets and record count are shown.',
      'Pick the sheets, the header row and the output shape, such as an array of objects or nested JSON.',
      'Copy the JSON or download it, either per sheet or as one combined file.',
    ],
    formats:
      'Input: .xlsx, .xls and .csv up to 25 MB and 200,000 rows. Output modes: array of objects, array of arrays, an object keyed by worksheet, or nested JSON built from dot-notation headers such as address.city. Choose formatted or minified output.',
    formatsHeading: 'Supported files and output',
    useCases:
      'Load spreadsheet data into an app or API, seed a database, build test fixtures from a sheet or hand data to a developer without writing a script.',
    privacy:
      'The file is read in your browser and never uploaded. Formulas are not run, only their stored values are read. Duplicate headers are made unique so no column is lost, and unsafe keys such as __proto__ are neutralised.',
    privacyHeading: 'Privacy and safety',
    faqs: [
      {
        question: 'Are leading zeros kept?',
        answer:
          'Yes. In CSV files every value is read as text so codes such as 00123 stay intact. For Excel files, cells stored as text keep their zeros; numbers formatted with a leading-zero number format come through as the underlying number.',
      },
      {
        question: 'Can I convert only some sheets?',
        answer:
          'Yes. Tick the sheets you want, download one sheet on its own, or combine the selected sheets into a single object keyed by sheet name.',
      },
      {
        question: 'What happens to empty cells and empty rows?',
        answer:
          'You choose: write empty cells as null, as an empty string, or leave the property out. Completely empty rows can be skipped.',
      },
    ],
    related: [
      { label: 'JSON to Excel converter', path: '/json-to-excel' },
      { label: 'JSON to table viewer', path: '/json-to-table' },
      { label: 'CSV to JSON converter', path: '/csv-to-json' },
    ],
  },
  '/json-to-table': {
    heading: 'View JSON as a searchable, sortable table',
    intro:
      'Paste or upload JSON and explore it as a table. Search across every cell, sort and filter columns, page through large datasets and expand or collapse nested objects. Resize, hide, reorder and rename columns, then copy or export what you see.',
    steps: [
      'Paste JSON, drop a file or load the sample.',
      'Search, sort and filter, and expand nested columns to see their children.',
      'Copy a cell, selected rows or the whole table, or export to Excel, CSV or HTML.',
    ],
    formats:
      'Input: a JSON array of objects, a single object, an array of arrays or an object that wraps an array. The table is virtualised so datasets of up to 200,000 rows stay smooth. Exports use the current search, sort, filters and visible columns.',
    formatsHeading: 'How the table works',
    useCases:
      'Inspect an API response, check a data export for odd values, compare records side by side or share a readable snapshot as an HTML table.',
    privacy:
      'Everything runs in your browser and your JSON is never uploaded. Cell values are displayed as text, never as HTML, and HTML exports are escaped. CSV exports protect cells that begin with = + - or @.',
    privacyHeading: 'Privacy and safety',
    faqs: [
      {
        question: 'How do I see nested data?',
        answer:
          'Columns that hold objects show an expand button. Expanding replaces the column with its child columns, and collapsing brings the parent back. Expand all and Collapse all work on every column at once.',
      },
      {
        question: 'Does the export include everything or only what I see?',
        answer:
          'The export follows the current view: your search, filters, sort order, hidden columns and renamed headers all apply to the exported file.',
      },
      {
        question: 'Can it handle large JSON files?',
        answer:
          'Yes. Only the visible rows are drawn, so tables with hundreds of thousands of rows scroll smoothly. Input is limited to 10 MB and 200,000 rows.',
      },
    ],
    related: [
      { label: 'JSON to Excel converter', path: '/json-to-excel' },
      { label: 'Excel to JSON converter', path: '/excel-to-json' },
      { label: 'CSV to JSON converter', path: '/csv-to-json' },
    ],
  },
};
