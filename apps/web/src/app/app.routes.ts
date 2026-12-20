import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/home/home.component').then((m) => m.HomeComponent),
  },
  {
    path: 'all-tools',
    loadComponent: () =>
      import('./features/home/all-tools.component').then((m) => m.AllToolsComponent),
  },
  {
    path: 'image-resizer',
    loadComponent: () =>
      import('./features/image-tools/image-resizer.component').then((m) => m.ImageResizerComponent),
  },
  {
    path: 'resize-image-in-cm',
    data: { defaultUnit: 'cm' },
    loadComponent: () =>
      import('./features/image-tools/image-resizer.component').then((m) => m.ImageResizerComponent),
  },
  {
    path: 'image-compressor',
    loadComponent: () =>
      import('./features/image-tools/image-compressor.component').then(
        (m) => m.ImageCompressorComponent,
      ),
  },
  {
    path: 'compress-image-to-20kb',
    data: { targetKb: 20 },
    loadComponent: () =>
      import('./features/image-tools/image-compressor.component').then(
        (m) => m.ImageCompressorComponent,
      ),
  },
  {
    path: 'compress-image-to-50kb',
    data: { targetKb: 50 },
    loadComponent: () =>
      import('./features/image-tools/image-compressor.component').then(
        (m) => m.ImageCompressorComponent,
      ),
  },
  {
    path: 'compress-image-to-100kb',
    data: { targetKb: 100 },
    loadComponent: () =>
      import('./features/image-tools/image-compressor.component').then(
        (m) => m.ImageCompressorComponent,
      ),
  },
  {
    path: 'crop-image',
    loadComponent: () =>
      import('./features/image-tools/image-editor.component').then((m) => m.ImageEditorComponent),
  },
  {
    path: 'convert-image',
    loadComponent: () =>
      import('./features/converters/image-converter.component').then(
        (m) => m.ImageConverterComponent,
      ),
  },
  {
    path: 'png-to-jpg',
    data: { presetRoute: 'png-to-jpg' },
    loadComponent: () =>
      import('./features/converters/image-converter.component').then(
        (m) => m.ImageConverterComponent,
      ),
  },
  {
    path: 'webp-to-jpg',
    data: { presetRoute: 'webp-to-jpg' },
    loadComponent: () =>
      import('./features/converters/image-converter.component').then(
        (m) => m.ImageConverterComponent,
      ),
  },
  {
    path: 'merge-pdf',
    loadComponent: () =>
      import('./features/pdf-tools/merge-pdf.component').then((m) => m.MergePdfComponent),
  },
  {
    path: 'split-pdf',
    loadComponent: () =>
      import('./features/pdf-tools/split-organize-pdf.component').then(
        (m) => m.SplitOrganizePdfComponent,
      ),
  },
  {
    path: 'jpg-to-pdf',
    loadComponent: () =>
      import('./features/converters/image-to-pdf.component').then((m) => m.ImageToPdfComponent),
  },
  {
    path: 'pdf-to-jpg',
    loadComponent: () =>
      import('./features/converters/pdf-to-image.component').then((m) => m.PdfToImageComponent),
  },
  {
    path: 'passport-photo-maker',
    loadComponent: () =>
      import('./features/government-tools/passport-photo-maker.component').then(
        (m) => m.PassportPhotoMakerComponent,
      ),
  },
  {
    path: 'signature-resizer',
    loadComponent: () =>
      import('./features/government-tools/signature-document-tool.component').then(
        (m) => m.SignatureDocumentToolComponent,
      ),
  },
  {
    path: 'smart-assistant',
    loadComponent: () =>
      import('./features/smart-assistant/smart-assistant.component').then(
        (m) => m.SmartAssistantComponent,
      ),
  },
  {
    path: 'qr-code-generator',
    loadComponent: () =>
      import('./features/utility-tools/qr-code-generator.component').then((m) => m.QrCodeGeneratorComponent),
  },
  {
    path: 'word-counter',
    loadComponent: () =>
      import('./features/utility-tools/word-counter.component').then((m) => m.WordCounterComponent),
  },
  {
    path: 'age-calculator',
    loadComponent: () =>
      import('./features/utility-tools/age-calculator.component').then((m) => m.AgeCalculatorComponent),
  },
  {
    path: 'percentage-calculator',
    loadComponent: () =>
      import('./features/utility-tools/percentage-calculator.component').then((m) => m.PercentageCalculatorComponent),
  },
  {
    path: 'unit-converter',
    loadComponent: () =>
      import('./features/utility-tools/unit-converter.component').then((m) => m.UnitConverterComponent),
  },
  {
    path: 'date-difference-calculator',
    loadComponent: () =>
      import('./features/utility-tools/date-difference-calculator.component').then((m) => m.DateDifferenceCalculatorComponent),
  },
  {
    path: 'time-calculator',
    loadComponent: () =>
      import('./features/utility-tools/time-calculator.component').then((m) => m.TimeCalculatorComponent),
  },
  {
    path: 'text-case-converter',
    loadComponent: () =>
      import('./features/utility-tools/text-case-converter.component').then((m) => m.TextCaseConverterComponent),
  },
  {
    path: 'password-generator',
    loadComponent: () =>
      import('./features/utility-tools/password-generator.component').then((m) => m.PasswordGeneratorComponent),
  },
  {
    path: 'color-picker',
    loadComponent: () =>
      import('./features/utility-tools/color-picker.component').then((m) => m.ColorPickerComponent),
  },
  {
    path: 'gst-calculator',
    loadComponent: () =>
      import('./features/utility-tools/gst-calculator.component').then((m) => m.GstCalculatorComponent),
  },
  {
    path: 'emi-calculator',
    loadComponent: () =>
      import('./features/utility-tools/emi-calculator.component').then((m) => m.EmiCalculatorComponent),
  },
  {
    path: 'salary-calculator',
    loadComponent: () =>
      import('./features/utility-tools/salary-calculator.component').then((m) => m.SalaryCalculatorComponent),
  },
  {
    path: 'discount-calculator',
    loadComponent: () =>
      import('./features/utility-tools/discount-calculator.component').then((m) => m.DiscountCalculatorComponent),
  },
  {
    path: 'currency-converter',
    loadComponent: () =>
      import('./features/utility-tools/currency-converter.component').then((m) => m.CurrencyConverterComponent),
  },
  {
    path: 'typing-speed-test',
    loadComponent: () =>
      import('./features/utility-tools/typing-speed-test.component').then((m) => m.TypingSpeedTestComponent),
  },
  {
    path: 'resume-builder',
    loadComponent: () =>
      import('./features/utility-tools/resume-builder.component').then((m) => m.ResumeBuilderComponent),
  },
  {
    path: 'invoice-generator',
    loadComponent: () =>
      import('./features/utility-tools/invoice-generator.component').then((m) => m.InvoiceGeneratorComponent),
  },
  {
    path: 'signature-maker',
    loadComponent: () =>
      import('./features/utility-tools/signature-maker.component').then((m) => m.SignatureMakerComponent),
  },
  {
    path: 'add-page-numbers-to-pdf',
    loadComponent: () =>
      import('./features/utility-tools/add-page-numbers-to-pdf.component').then((m) => m.AddPageNumbersToPdfComponent),
  },
  {
    path: 'image-watermark',
    loadComponent: () =>
      import('./features/utility-tools/image-watermark.component').then((m) => m.ImageWatermarkComponent),
  },
  {
    path: 'csv-to-json',
    loadComponent: () =>
      import('./features/utility-tools/csv-to-json.component').then((m) => m.CsvToJsonComponent),
  },
  {
    path: 'json-to-excel',
    loadComponent: () =>
      import('./features/utility-tools/json-to-excel.component').then((m) => m.JsonToExcelComponent),
  },
  {
    path: 'excel-to-json',
    loadComponent: () =>
      import('./features/utility-tools/excel-to-json.component').then((m) => m.ExcelToJsonComponent),
  },
  {
    path: 'json-to-table',
    loadComponent: () =>
      import('./features/utility-tools/json-to-table.component').then((m) => m.JsonToTableComponent),
  },
  {
    path: 'word-to-pdf',
    loadComponent: () =>
      import('./features/utility-tools/word-to-pdf.component').then((m) => m.WordToPdfComponent),
  },
  {
    path: '**',
    loadComponent: () =>
      import('./features/home/not-found.component').then((m) => m.NotFoundComponent),
  },
];
