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
    path: '**',
    loadComponent: () =>
      import('./features/home/not-found.component').then((m) => m.NotFoundComponent),
  },
];
