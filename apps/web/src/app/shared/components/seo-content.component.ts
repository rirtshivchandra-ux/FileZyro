import { Component, DestroyRef, OnInit, inject, input, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';

interface SeoFaq {
  question: string;
  answer: string;
}

interface RelatedTool {
  label: string;
  path: string;
}

export interface SeoContentPage {
  formatsHeading?: string;
  privacyHeading?: string;
  heading: string;
  intro: string;
  steps: string[];
  formats: string;
  useCases: string;
  privacy: string;
  faqs: SeoFaq[];
  related: RelatedTool[];
}

const PAGES: Record<string, SeoContentPage> = {
  '/all-tools': {
    heading: 'Online image, PDF and file tools',
    intro: 'Browse FileZyro tools by task, from resizing and format conversion to PDF page organization.',
    steps: ['Choose a tool that matches your file and desired result.', 'Review its supported formats and processing mode before selecting files.'],
    formats: 'Available tools work with common image formats such as JPEG, PNG and WebP, as well as PDF documents. Individual tool pages list their exact inputs and outputs.',
    useCases: 'Use the directory to find image resizing, compression, cropping, conversion, passport-photo preparation and PDF utilities.',
    privacy: 'Processing location varies by tool. Browser-based tools work on your device; server-assisted tools send files to FileZyro for processing. Check each tool’s notice before uploading.',
    faqs: [{ question: 'How do I find a specific tool?', answer: 'Use the directory filter or follow a descriptive link to the tool page. Each page explains its accepted files and available settings.' }],
    related: [
      { label: 'Resize images online', path: '/image-resizer' },
      { label: 'Convert JPG images to PDF', path: '/jpg-to-pdf' },
      { label: 'Merge PDF files', path: '/merge-pdf' },
    ],
  },
  '/image-resizer': {
    heading: 'Resize images online by pixels, percentage or print size',
    intro: 'Set exact width and height, keep the original proportions, or scale images by a percentage. The resizer supports batch selection and provides a preview before you download the result.',
    steps: ['Add one or more images and choose pixels, percentage or a physical unit.', 'Set dimensions and optional image settings, then select Resize Images.', 'Review the output and download a result or ZIP archive.'],
    formats: 'JPEG, PNG, WebP, AVIF and TIFF are listed as supported inputs; animated formats are processed from a static frame where applicable.',
    useCases: 'Prepare images for web pages, email attachments, presentations and print layouts that need specific dimensions.',
    privacy: 'Standard image resizing runs in your browser. The file is not sent to the server for this operation.',
    faqs: [{ question: 'Can I resize several images at once?', answer: 'Yes. Select multiple supported images, apply the dimensions, and download the processed results together.' }],
    related: [
      { label: 'Compress images to reduce file size', path: '/image-compressor' },
      { label: 'Resize an image in centimeters', path: '/resize-image-in-cm' },
      { label: 'Crop and edit an image', path: '/crop-image' },
      { label: 'Add a watermark to images', path: '/image-watermark' },
    ],
  },
  '/resize-image-in-cm': {
    heading: 'Resize an image in centimeters for print',
    intro: 'Enter physical width and height in centimeters, millimeters or inches and choose a DPI value to calculate pixel dimensions for a print or document layout.',
    steps: ['Upload a supported image and select centimeters as the measurement unit.', 'Enter the intended dimensions and choose the print DPI.', 'Resize, check the result, and download the image.'],
    formats: 'The resizer accepts JPEG, PNG, WebP, AVIF and TIFF inputs. Output options depend on the selected format.',
    useCases: 'Set predictable physical image dimensions for forms, print layouts, badges or other designs that specify measurements.',
    privacy: 'The standard resize operation runs locally in your browser; no image upload is needed for it.',
    faqs: [{ question: 'Why does DPI affect pixel dimensions?', answer: 'DPI describes how many image pixels are placed per inch. At the same physical size, a higher DPI produces more pixels.' }],
    related: [
      { label: 'Resize images online by pixels', path: '/image-resizer' },
      { label: 'Make a passport-style photo', path: '/passport-photo-maker' },
      { label: 'Compress an image', path: '/image-compressor' },
    ],
  },
  '/image-compressor': {
    heading: 'Compress images online to a target size or quality',
    intro: 'Choose a target file size or adjust image quality to reduce the size of supported photos. Compare the output before downloading.',
    steps: ['Add an image and choose target-size or quality mode.', 'Enter the size limit or adjust quality settings, then start compression.', 'Review the result and download it when it meets your needs.'],
    formats: 'JPEG, PNG, WebP and other formats shown in the tool’s upload control are supported. Output format options depend on the chosen mode.',
    useCases: 'Prepare smaller images for uploads, messages and websites, or work toward a file-size limit.',
    privacy: 'Quality mode is processed in the browser. Exact target-size compression uses FileZyro’s server-assisted processing; review the interface notice before sending a file.',
    faqs: [{ question: 'Will compression always reach my exact size?', answer: 'The tool optimizes toward the selected limit and reports whether the target was achieved. Some images cannot meet a very small limit without visible quality loss.' }],
    related: [
      { label: 'Compress an image to 20 KB', path: '/compress-image-to-20kb' },
      { label: 'Compress an image to 50 KB', path: '/compress-image-to-50kb' },
      { label: 'Compress an image to 100 KB', path: '/compress-image-to-100kb' },
      { label: 'Add a watermark to images', path: '/image-watermark' },
    ],
  },
  '/compress-image-to-20kb': {
    heading: 'Compress an image to 20 KB',
    intro: 'Use the 20 KB preset to optimize a photo toward a small file-size limit. The result depends on the source image, dimensions and format; inspect the reported output before using it.',
    steps: ['Select a JPEG, PNG or WebP image.', 'Keep the 20 KB target or adjust dimensions and options if needed.', 'Run compression and check whether the output meets the target.'],
    formats: 'JPEG, PNG and WebP inputs are supported by the target-size workflow.',
    useCases: 'Create a smaller image for a form upload or service that specifies a 20 KB maximum.',
    privacy: 'Target-size compression is server-assisted. Files are processed by FileZyro’s API; do not upload sensitive images unless you are comfortable with that processing.',
    faqs: [{ question: 'Can every image be reduced to 20 KB?', answer: 'No. The achievable size depends on image complexity, dimensions and quality. The tool reports the actual output and whether the target was reached.' }],
    related: [
      { label: 'Compress an image to 50 KB', path: '/compress-image-to-50kb' },
      { label: 'Compress an image to 100 KB', path: '/compress-image-to-100kb' },
      { label: 'Resize an image online', path: '/image-resizer' },
    ],
  },
  '/compress-image-to-50kb': {
    heading: 'Compress an image to 50 KB',
    intro: 'Optimize an image toward a 50 KB target with iterative compression. Review the final dimensions and file size because a target may not be achievable for every source image.',
    steps: ['Choose a JPEG, PNG or WebP image.', 'Run the 50 KB preset and adjust options if the source is unusually large.', 'Check the reported output size before downloading.'],
    formats: 'JPEG, PNG and WebP images are supported by the target-size workflow.',
    useCases: 'Prepare lighter image uploads for websites and services that set a 50 KB file-size limit.',
    privacy: 'Target-size compression is server-assisted. The selected file is sent to FileZyro’s API for processing; avoid uploading sensitive files.',
    faqs: [{ question: 'Does the 50 KB target change image dimensions?', answer: 'The tool tries quality optimization first and reports its diagnostics. Whether dimensions change depends on your selected settings.' }],
    related: [
      { label: 'Compress an image to 20 KB', path: '/compress-image-to-20kb' },
      { label: 'Compress an image to 100 KB', path: '/compress-image-to-100kb' },
      { label: 'Resize an image in centimeters', path: '/resize-image-in-cm' },
    ],
  },
  '/compress-image-to-100kb': {
    heading: 'Compress an image to 100 KB',
    intro: 'Reduce an image toward a 100 KB limit using the dedicated preset. Compression results vary with source dimensions, image detail and format.',
    steps: ['Select a supported image file.', 'Start the 100 KB compression preset.', 'Review the resulting file size and quality before downloading.'],
    formats: 'The target-size workflow accepts JPEG, PNG and WebP images.',
    useCases: 'Prepare a smaller photo for a service or upload that specifies a 100 KB maximum.',
    privacy: 'Target-size compression is server-assisted and sends the selected image to FileZyro’s processing API. Do not upload sensitive files.',
    faqs: [{ question: 'What if the image is still larger than 100 KB?', answer: 'Try reducing its dimensions or using a different output format if available. The tool reports the result instead of claiming an unmet target.' }],
    related: [
      { label: 'Compress an image to 20 KB', path: '/compress-image-to-20kb' },
      { label: 'Compress an image to 50 KB', path: '/compress-image-to-50kb' },
      { label: 'Compress images with custom settings', path: '/image-compressor' },
    ],
  },
  '/crop-image': {
    heading: 'Crop, rotate and adjust images online',
    intro: 'Set a crop area, rotate or flip a photo, and tune common image adjustments before exporting. A preview helps you review edits before download.',
    steps: ['Upload an image and set the crop area or rotation.', 'Adjust available visual settings and output options.', 'Process the image and download the reviewed result.'],
    formats: 'JPEG, PNG and WebP image inputs are supported by the editor.',
    useCases: 'Trim unwanted edges, straighten a photo, prepare a thumbnail or make basic brightness and contrast adjustments.',
    privacy: 'Image edits run in the browser. Your selected image stays on your device during this operation.',
    faqs: [{ question: 'Can I crop and rotate in one edit?', answer: 'Yes. Configure the crop and rotation settings before processing the image.' }],
    related: [
      { label: 'Resize an image online', path: '/image-resizer' },
      { label: 'Compress an image', path: '/image-compressor' },
      { label: 'Convert PNG to JPG', path: '/png-to-jpg' },
      { label: 'Add a watermark to images', path: '/image-watermark' },
    ],
  },
  '/convert-image': {
    heading: 'Convert image formats online',
    intro: 'Convert supported image files between common web and photo formats. Select an output format and review the result before downloading.',
    steps: ['Add an image or a batch of images.', 'Choose the desired output format and any available settings.', 'Convert and download the finished files.'],
    formats: 'The converter lists JPEG, PNG, WebP, AVIF and TIFF formats; exact input and output combinations depend on browser support.',
    useCases: 'Create a compatible format for websites, documents, image editors or sharing.',
    privacy: 'Standard image conversion runs locally in the browser. Large or unsupported formats may depend on the available processing engine.',
    faqs: [{ question: 'Will converting a format preserve transparency?', answer: 'Transparency depends on the target format. JPEG does not support transparency, while PNG and WebP can.' }],
    related: [
      { label: 'Convert PNG to JPG', path: '/png-to-jpg' },
      { label: 'Convert WebP to JPG', path: '/webp-to-jpg' },
      { label: 'Resize images online', path: '/image-resizer' },
      { label: 'Add a watermark to images', path: '/image-watermark' },
    ],
  },
  '/png-to-jpg': {
    heading: 'Convert PNG to JPG online',
    intro: 'Turn PNG images into JPG files for services and workflows that accept JPEG. Since JPG does not support transparency, transparent areas are flattened during conversion.',
    steps: ['Select one or more PNG images.', 'Choose the available JPG output settings.', 'Convert and download the resulting JPG files.'],
    formats: 'PNG input with JPG/JPEG output.',
    useCases: 'Make screenshots and photos compatible with websites or forms that request JPG files.',
    privacy: 'This image conversion runs in your browser; files are not uploaded for the standard conversion.',
    faqs: [{ question: 'What happens to transparent pixels?', answer: 'JPG has no transparent channel. Transparent areas are rendered against a background during conversion.' }],
    related: [
      { label: 'Convert WebP to JPG', path: '/webp-to-jpg' },
      { label: 'Convert other image formats', path: '/convert-image' },
      { label: 'Compress an image to 50 KB', path: '/compress-image-to-50kb' },
    ],
  },
  '/webp-to-jpg': {
    heading: 'Convert WebP to JPG online',
    intro: 'Convert WebP images to the widely supported JPEG format for apps and services that do not accept WebP files.',
    steps: ['Choose WebP images from your device.', 'Select the available JPG output quality.', 'Convert, review and download the JPEG files.'],
    formats: 'WebP input with JPG/JPEG output.',
    useCases: 'Prepare downloaded web images for document editors, older software or upload forms that expect JPEG.',
    privacy: 'Standard WebP conversion runs in your browser. Your source image is not sent to the server for this operation.',
    faqs: [{ question: 'Can a JPG retain WebP transparency?', answer: 'No. JPEG does not support transparency, so transparent pixels are flattened during conversion.' }],
    related: [
      { label: 'Convert PNG to JPG', path: '/png-to-jpg' },
      { label: 'Convert other image formats', path: '/convert-image' },
      { label: 'Crop and edit an image', path: '/crop-image' },
    ],
  },
  '/merge-pdf': {
    heading: 'Merge PDF files online',
    intro: 'Combine multiple PDF documents into one file and arrange their order before merging. The resulting document keeps the sequence you choose.',
    steps: ['Select at least two PDF files.', 'Drag the files into the order you want.', 'Merge and download the combined PDF.'],
    formats: 'PDF documents are accepted as input; the merged output is a PDF.',
    useCases: 'Combine related reports, scanned pages or other documents into a single file for sharing and organization.',
    privacy: 'The default merge option uses browser-side PDF processing. The tool also offers a server mode for larger files; review the selected mode before processing.',
    faqs: [{ question: 'Can I change the page order?', answer: 'Yes. Arrange the selected PDF files in the desired order before choosing Merge PDFs.' }],
    related: [
      { label: 'Split and organize PDF pages', path: '/split-pdf' },
      { label: 'Convert JPG images to PDF', path: '/jpg-to-pdf' },
      { label: 'Convert PDF pages to JPG', path: '/pdf-to-jpg' },
      { label: 'Add page numbers to a PDF', path: '/add-page-numbers-to-pdf' },
    ],
  },
  '/split-pdf': {
    heading: 'Split and organize PDF pages',
    intro: 'Review PDF pages visually, then reorder, rotate, remove, duplicate or extract pages and export the updated document.',
    steps: ['Open a PDF and review its page thumbnails.', 'Arrange pages and choose the operations you need.', 'Export the edited PDF or split results.'],
    formats: 'PDF input and PDF output. Some export options may produce a ZIP containing multiple PDFs.',
    useCases: 'Separate selected pages, remove unwanted pages or rearrange a document before sharing.',
    privacy: 'The standard PDF page editing workflow runs locally in your browser.',
    faqs: [{ question: 'Can I reorder pages before saving?', answer: 'Yes. Use the visual page organizer to set the sequence and then export the PDF.' }],
    related: [
      { label: 'Merge PDF files', path: '/merge-pdf' },
      { label: 'Convert PDF pages to JPG', path: '/pdf-to-jpg' },
      { label: 'Convert JPG images to PDF', path: '/jpg-to-pdf' },
      { label: 'Add page numbers to a PDF', path: '/add-page-numbers-to-pdf' },
    ],
  },
  '/jpg-to-pdf': {
    heading: 'Convert JPG images to PDF',
    intro: 'Place one or more images into a PDF with page-size and layout options. Review the document before downloading it.',
    steps: ['Select JPG, PNG or WebP images.', 'Choose page size and fit settings where available.', 'Create and download the PDF.'],
    formats: 'JPEG, PNG and WebP image inputs; PDF output.',
    useCases: 'Create a printable PDF from photos, scans or image pages for convenient sharing.',
    privacy: 'Image-to-PDF conversion runs in your browser and does not upload source images.',
    faqs: [{ question: 'Can I put multiple images in one PDF?', answer: 'Yes. Add multiple images and arrange them before creating the PDF.' }],
    related: [
      { label: 'Merge PDF documents', path: '/merge-pdf' },
      { label: 'Split and organize PDF pages', path: '/split-pdf' },
      { label: 'Convert PDF pages to JPG', path: '/pdf-to-jpg' },
      { label: 'Add page numbers to a PDF', path: '/add-page-numbers-to-pdf' },
    ],
  },
  '/pdf-to-jpg': {
    heading: 'Convert PDF pages to JPG or PNG',
    intro: 'Render PDF pages as image files in your browser. Choose output settings and download individual images or a ZIP archive.',
    steps: ['Select a PDF document.', 'Choose an image format and rendering options.', 'Render the pages and download the images.'],
    formats: 'PDF input; JPG or PNG page images as output.',
    useCases: 'Create image previews of document pages for presentations, sharing or image-based workflows.',
    privacy: 'PDF pages are rendered locally in your browser using PDF.js; the document is not uploaded for this conversion.',
    faqs: [{ question: 'Can I convert every page?', answer: 'The tool renders pages from the selected PDF. Large documents may take longer and are subject to browser memory limits.' }],
    related: [
      { label: 'Convert JPG images to PDF', path: '/jpg-to-pdf' },
      { label: 'Split and organize PDF pages', path: '/split-pdf' },
      { label: 'Merge PDF documents', path: '/merge-pdf' },
      { label: 'Add page numbers to a PDF', path: '/add-page-numbers-to-pdf' },
    ],
  },
  '/passport-photo-maker': {
    heading: 'Passport-style photo maker',
    intro: 'Prepare a portrait image on a plain background, choose available dimensions and file-size settings, and create an individual photo or printable sheet. Always check the latest instructions from the destination service before submitting.',
    steps: ['Upload a portrait image and select a preset or custom dimensions.', 'Review the crop, background and file-size options.', 'Generate the image or sheet and inspect it before download.'],
    formats: 'JPEG, PNG and WebP image inputs; the tool provides image and printable PDF outputs.',
    useCases: 'Prepare a passport-style portrait or arrange multiple photos on a printable page.',
    privacy: 'Photo generation uses FileZyro’s server-assisted image processing. Do not upload sensitive images unless you accept that processing.',
    faqs: [{ question: 'Does a preset guarantee that a photo will be accepted?', answer: 'No. Requirements vary and can change. Confirm the current dimensions, background, file-size and capture rules with the relevant organization.' }],
    related: [
      { label: 'Resize a signature image', path: '/signature-resizer' },
      { label: 'Resize image dimensions in centimeters', path: '/resize-image-in-cm' },
      { label: 'Compress an image', path: '/image-compressor' },
      { label: 'Draw or type a signature (PNG)', path: '/signature-maker' },
    ],
  },
  '/signature-resizer': {
    heading: 'Resize a signature image and prepare a two-sided document PDF',
    intro: 'Resize or compress a scanned signature image with the available dimension and file-size controls. The page also includes a separate tool for placing front and back document images on one PDF page.',
    steps: ['Choose the signature or document workflow and add supported images.', 'Set the desired dimensions and output options.', 'Process the file, review the result and download it.'],
    formats: 'JPEG, PNG and WebP image inputs are available for the signature and document workflows.',
    useCases: 'Prepare a legible signature image or arrange both sides of a card on one PDF page.',
    privacy: 'Signature resizing and document preparation use server-assisted processing. Avoid uploading personal documents unless you accept this processing.',
    faqs: [{ question: 'Does the tool change or create signature strokes?', answer: 'No. It resizes or compresses the supplied image; it does not create a signature or certify that an output meets a submission requirement.' }],
    related: [
      { label: 'Make a passport-style photo', path: '/passport-photo-maker' },
      { label: 'Resize image dimensions in centimeters', path: '/resize-image-in-cm' },
      { label: 'Compress an image', path: '/image-compressor' },
      { label: 'Draw or type a signature (PNG)', path: '/signature-maker' },
    ],
  },
  '/smart-assistant': {
    heading: 'Describe a file task with the Smart Assistant',
    intro: 'Write a plain-language request for an image or PDF task. The assistant extracts options for you to review before using the matching FileZyro processing tool.',
    steps: ['Describe the desired dimensions, format or size limit.', 'Review the parsed settings and make any corrections.', 'Choose the relevant tool and process your file.'],
    formats: 'Available formats depend on the image or PDF tool selected for the requested operation.',
    useCases: 'Use the assistant when you know the result you need but are unsure which settings to choose.',
    privacy: 'The assistant interprets your written instructions. File processing depends on the selected tool and its browser or server mode; review that tool’s notice before uploading.',
    faqs: [{ question: 'Does the assistant process files without confirmation?', answer: 'No. Review the parsed options and choose the processing action yourself.' }],
    related: [
      { label: 'Resize images online', path: '/image-resizer' },
      { label: 'Compress an image to 50 KB', path: '/compress-image-to-50kb' },
      { label: 'Merge PDF files', path: '/merge-pdf' },
    ],
  },
};

@Component({
  selector: 'app-seo-guide',
  standalone: true,
  imports: [RouterLink],
  template: `
    @let content = page();
      <section class="mx-auto w-full max-w-5xl px-4 pb-10 pt-2 sm:px-6 lg:px-8" aria-labelledby="tool-guide-heading">
        <div class="border-t border-[var(--fs-border)] pt-7">
          <h2 id="tool-guide-heading" class="text-lg font-semibold text-[var(--fs-text)]">{{ content.heading }}</h2>
          <p class="mt-2 max-w-3xl text-sm leading-6 text-[var(--fs-text-muted)]">{{ content.intro }}</p>

          <div class="mt-6 grid gap-6 md:grid-cols-2">
            <section>
              <h3 class="text-sm font-semibold text-[var(--fs-text)]">How to use this tool</h3>
              <ol class="mt-2 list-inside list-decimal space-y-1.5 text-sm leading-6 text-[var(--fs-text-muted)]">
                @for (step of content.steps; track step) {
                  <li>{{ step }}</li>
                }
              </ol>
            </section>
            <section>
              <h3 class="text-sm font-semibold text-[var(--fs-text)]">{{ content.formatsHeading ?? 'Supported formats' }}</h3>
              <p class="mt-2 text-sm leading-6 text-[var(--fs-text-muted)]">{{ content.formats }}</p>
            </section>
            <section>
              <h3 class="text-sm font-semibold text-[var(--fs-text)]">Common uses</h3>
              <p class="mt-2 text-sm leading-6 text-[var(--fs-text-muted)]">{{ content.useCases }}</p>
            </section>
            <section>
              <h3 class="text-sm font-semibold text-[var(--fs-text)]">{{ content.privacyHeading ?? 'File processing and privacy' }}</h3>
              <p class="mt-2 text-sm leading-6 text-[var(--fs-text-muted)]">{{ content.privacy }}</p>
            </section>
          </div>

          <section class="mt-6">
            <h3 class="text-sm font-semibold text-[var(--fs-text)]">Frequently asked questions</h3>
            <dl class="mt-2 divide-y divide-[var(--fs-border)] border-y border-[var(--fs-border)]">
              @for (faq of content.faqs; track faq.question) {
                <div class="py-3">
                  <dt class="text-sm font-medium text-[var(--fs-text)]">{{ faq.question }}</dt>
                  <dd class="mt-1 text-sm leading-6 text-[var(--fs-text-muted)]">{{ faq.answer }}</dd>
                </div>
              }
            </dl>
          </section>

          <nav class="mt-6" aria-label="Related tools">
            <h3 class="text-sm font-semibold text-[var(--fs-text)]">Related tools</h3>
            <ul class="mt-2 flex flex-wrap gap-x-5 gap-y-2">
              @for (tool of content.related; track tool.path) {
                <li><a [routerLink]="tool.path" class="text-sm font-medium text-[var(--fs-primary)] underline-offset-4 hover:underline">{{ tool.label }}</a></li>
              }
            </ul>
          </nav>
        </div>
      </section>
  `,
})
export class SeoGuideComponent {
  readonly page = input.required<SeoContentPage>();
}

@Component({
  selector: 'app-seo-content',
  standalone: true,
  imports: [SeoGuideComponent],
  template: `
    @if (page(); as content) {
      <app-seo-guide [page]="content" />
    }
  `,
})
export class SeoContentComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  readonly page = signal<SeoContentPage | null>(this.getPage(this.router.url));

  ngOnInit(): void {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((event) => this.page.set(this.getPage(event.urlAfterRedirects)));
  }

  private getPage(url: string): SeoContentPage | null {
    const path = url.split(/[?#]/, 1)[0].replace(/\/+$/, '') || '/';
    return PAGES[path] ?? null;
  }
}
