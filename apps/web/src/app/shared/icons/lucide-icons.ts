import { ChangeDetectionStrategy, Component, Directive, ViewEncapsulation, input } from '@angular/core';

type SvgAttrs = Readonly<Record<string, string | number>>;
type SvgNode = readonly ['path' | 'line' | 'circle' | 'rect' | 'polyline' | 'polygon' | 'ellipse', SvgAttrs];

const LUCIDE_ICON_TEMPLATE = `
@for (child of nodes; track $index) {
  @let attrs = child[1];
  @switch (child[0]) {
    @case ('path') { <svg:path [attr.d]="attrs['d']" /> }
    @case ('line') { <svg:line [attr.x1]="attrs['x1']" [attr.x2]="attrs['x2']" [attr.y1]="attrs['y1']" [attr.y2]="attrs['y2']" /> }
    @case ('circle') { <svg:circle [attr.cx]="attrs['cx']" [attr.cy]="attrs['cy']" [attr.r]="attrs['r']" /> }
    @case ('rect') { <svg:rect [attr.x]="attrs['x']" [attr.y]="attrs['y']" [attr.width]="attrs['width']" [attr.height]="attrs['height']" [attr.rx]="attrs['rx']" [attr.ry]="attrs['ry']" /> }
    @case ('polyline') { <svg:polyline [attr.points]="attrs['points']" /> }
    @case ('polygon') { <svg:polygon [attr.points]="attrs['points']" /> }
    @case ('ellipse') { <svg:ellipse [attr.cx]="attrs['cx']" [attr.cy]="attrs['cy']" [attr.rx]="attrs['rx']" [attr.ry]="attrs['ry']" /> }
  }
}
`;

const LUCIDE_HOST = {
  '[attr.width]': 'size()',
  '[attr.height]': 'size()',
  '[attr.stroke-width]': 'strokeWidth()',
  '[attr.stroke]': 'color()',
  viewBox: '0 0 24 24',
  fill: 'none',
  'stroke-linecap': 'round',
  'stroke-linejoin': 'round',
} as const;

@Directive()
abstract class LucideLocalBase {
  abstract readonly nodes: readonly SvgNode[];
  readonly size = input<number | string>(24);
  readonly strokeWidth = input<number | string>(2);
  readonly color = input<string>('currentColor');
}

@Component({
  selector: "svg[lucideCircleExclamationPoint], svg[lucideAlertCircle], svg[lucideCircleAlert]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideAlertCircle extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["circle",{"cx":"12","cy":"12","r":"10"}],["line",{"x1":"12","x2":"12","y1":"8","y2":"12"}],["line",{"x1":"12","x2":"12.01","y1":"16","y2":"16"}]];
}

@Component({
  selector: "svg[lucideTriangleExclamationPoint], svg[lucideAlertTriangle], svg[lucideTriangleAlert]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideAlertTriangle extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"}],["path",{"d":"M12 9v4"}],["path",{"d":"M12 17h.01"}]];
}

@Component({
  selector: "svg[lucideArchive]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideArchive extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["rect",{"width":"20","height":"5","x":"2","y":"3","rx":"1"}],["path",{"d":"M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"}],["path",{"d":"M10 12h4"}]];
}

@Component({
  selector: "svg[lucideArrowLeft]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideArrowLeft extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"m12 19-7-7 7-7"}],["path",{"d":"M19 12H5"}]];
}

@Component({
  selector: "svg[lucideArrowRight]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideArrowRight extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"M5 12h14"}],["path",{"d":"m12 5 7 7-7 7"}]];
}

@Component({
  selector: "svg[lucideArrowUpRight]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideArrowUpRight extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"M7 7h10v10"}],["path",{"d":"M7 17 17 7"}]];
}

@Component({
  selector: "svg[lucideCircleCheck], svg[lucideCheckCircle2]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideCheckCircle2 extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["circle",{"cx":"12","cy":"12","r":"10"}],["path",{"d":"m16 9-5.5 5.5L8 12"}]];
}

@Component({
  selector: "svg[lucideChevronDown]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideChevronDown extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"m6 9 6 6 6-6"}]];
}

@Component({
  selector: "svg[lucideCopyPlus]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideCopyPlus extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["line",{"x1":"15","x2":"15","y1":"12","y2":"18"}],["line",{"x1":"12","x2":"18","y1":"15","y2":"15"}],["rect",{"width":"14","height":"14","x":"8","y":"8","rx":"2","ry":"2"}],["path",{"d":"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"}]];
}

@Component({
  selector: "svg[lucideCpu]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideCpu extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"M12 20v2"}],["path",{"d":"M12 2v2"}],["path",{"d":"M17 20v2"}],["path",{"d":"M17 2v2"}],["path",{"d":"M2 12h2"}],["path",{"d":"M2 17h2"}],["path",{"d":"M2 7h2"}],["path",{"d":"M20 12h2"}],["path",{"d":"M20 17h2"}],["path",{"d":"M20 7h2"}],["path",{"d":"M7 20v2"}],["path",{"d":"M7 2v2"}],["rect",{"x":"4","y":"4","width":"16","height":"16","rx":"2"}],["rect",{"x":"8","y":"8","width":"8","height":"8","rx":"1"}]];
}

@Component({
  selector: "svg[lucideCrop]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideCrop extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"M6 2v14a2 2 0 0 0 2 2h14"}],["path",{"d":"M18 22V8a2 2 0 0 0-2-2H2"}]];
}

@Component({
  selector: "svg[lucideDownload]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideDownload extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"M12 15V3"}],["path",{"d":"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"}],["path",{"d":"m7 10 5 5 5-5"}]];
}

@Component({
  selector: "svg[lucideExternalLink]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideExternalLink extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"M15 3h6v6"}],["path",{"d":"M10 14 21 3"}],["path",{"d":"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"}]];
}

@Component({
  selector: "svg[lucideEye]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideEye extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"}],["circle",{"cx":"12","cy":"12","r":"3"}]];
}

@Component({
  selector: "svg[lucideFile]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideFile extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"}],["path",{"d":"M14 2v5a1 1 0 0 0 1 1h5"}]];
}

@Component({
  selector: "svg[lucideFileImage]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideFileImage extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"}],["path",{"d":"M14 2v5a1 1 0 0 0 1 1h5"}],["circle",{"cx":"10","cy":"12","r":"2"}],["path",{"d":"m20 17-1.296-1.296a2.41 2.41 0 0 0-3.408 0L9 22"}]];
}

@Component({
  selector: "svg[lucideFilePlusCorner], svg[lucideFilePlus2]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideFilePlus2 extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"M11.35 22H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.706.706l3.588 3.588A2.4 2.4 0 0 1 20 8v5.35"}],["path",{"d":"M14 2v5a1 1 0 0 0 1 1h5"}],["path",{"d":"M14 19h6"}],["path",{"d":"M17 16v6"}]];
}

@Component({
  selector: "svg[lucideFiles]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideFiles extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"M15 2h-4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8"}],["path",{"d":"M16.706 2.706A2.4 2.4 0 0 0 15 2v5a1 1 0 0 0 1 1h5a2.4 2.4 0 0 0-.706-1.706z"}],["path",{"d":"M5 7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 1.732-1"}]];
}

@Component({
  selector: "svg[lucideGauge]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideGauge extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"m12 14 4-4"}],["path",{"d":"M3.34 19a10 10 0 1 1 17.32 0"}]];
}

@Component({
  selector: "svg[lucideGripVertical]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideGripVertical extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["circle",{"cx":"9","cy":"12","r":"1"}],["circle",{"cx":"9","cy":"5","r":"1"}],["circle",{"cx":"9","cy":"19","r":"1"}],["circle",{"cx":"15","cy":"12","r":"1"}],["circle",{"cx":"15","cy":"5","r":"1"}],["circle",{"cx":"15","cy":"19","r":"1"}]];
}

@Component({
  selector: "svg[lucideImage]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideImage extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["rect",{"width":"18","height":"18","x":"3","y":"3","rx":"2","ry":"2"}],["circle",{"cx":"9","cy":"9","r":"2"}],["path",{"d":"m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"}]];
}

@Component({
  selector: "svg[lucideInfo]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideInfo extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["circle",{"cx":"12","cy":"12","r":"10"}],["path",{"d":"M12 16v-4"}],["path",{"d":"M12 8h.01"}]];
}

@Component({
  selector: "svg[lucideMaximize2]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideMaximize2 extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"M15 3h6v6"}],["path",{"d":"m21 3-7 7"}],["path",{"d":"m3 21 7-7"}],["path",{"d":"M9 21H3v-6"}]];
}

@Component({
  selector: "svg[lucideMenu]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideMenu extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"M4 5h16"}],["path",{"d":"M4 12h16"}],["path",{"d":"M4 19h16"}]];
}

@Component({
  selector: "svg[lucideMinimize2]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideMinimize2 extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"m14 10 7-7"}],["path",{"d":"M20 10h-6V4"}],["path",{"d":"m3 21 7-7"}],["path",{"d":"M4 14h6v6"}]];
}

@Component({
  selector: "svg[lucideMoon]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideMoon extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"}]];
}

@Component({
  selector: "svg[lucideMoveHorizontal]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideMoveHorizontal extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"m18 8 4 4-4 4"}],["path",{"d":"M2 12h20"}],["path",{"d":"m6 8-4 4 4 4"}]];
}

@Component({
  selector: "svg[lucidePenTool]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucidePenTool extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"m18 13-.654-4.736a4 4 0 0 0-2.756-3.266l-9.163-2.9a2 2 0 0 0-2.017.493l-.82.819a2 2 0 0 0-.492 2.017l2.9 9.163a4 4 0 0 0 3.266 2.756L13 18"}],["path",{"d":"M18.648 12.352a1.205 1.205 0 0 1 1.704 0l1.296 1.296a1.205 1.205 0 0 1 0 1.704l-6.296 6.296a1.205 1.205 0 0 1-1.704 0l-1.296-1.296a1.205 1.205 0 0 1 0-1.704z"}],["path",{"d":"m3 3 6.586 6.586"}],["circle",{"cx":"11","cy":"11","r":"2"}]];
}

@Component({
  selector: "svg[lucidePlus]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucidePlus extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"M5 12h14"}],["path",{"d":"M12 5v14"}]];
}

@Component({
  selector: "svg[lucideRedo2]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideRedo2 extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"m15 14 5-5-5-5"}],["path",{"d":"M20 9H9.5A5.5 5.5 0 0 0 4 14.5 5.5 5.5 0 0 0 9.5 20H13"}]];
}

@Component({
  selector: "svg[lucideRefreshCw]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideRefreshCw extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"}],["path",{"d":"M21 3v5h-5"}],["path",{"d":"M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"}],["path",{"d":"M8 16H3v5"}]];
}

@Component({
  selector: "svg[lucideRepeat]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideRepeat extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"m17 2 4 4-4 4"}],["path",{"d":"M3 11v-1a4 4 0 0 1 4-4h14"}],["path",{"d":"m7 22-4-4 4-4"}],["path",{"d":"M21 13v1a4 4 0 0 1-4 4H3"}]];
}

@Component({
  selector: "svg[lucideRotateCcw]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideRotateCcw extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"}],["path",{"d":"M3 3v5h5"}]];
}

@Component({
  selector: "svg[lucideRotateCw]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideRotateCw extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"}],["path",{"d":"M21 3v5h-5"}]];
}

@Component({
  selector: "svg[lucideRuler]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideRuler extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z"}],["path",{"d":"m14.5 12.5 2-2"}],["path",{"d":"m11.5 9.5 2-2"}],["path",{"d":"m8.5 6.5 2-2"}],["path",{"d":"m17.5 15.5 2-2"}]];
}

@Component({
  selector: "svg[lucideScissors]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideScissors extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["circle",{"cx":"6","cy":"6","r":"3"}],["path",{"d":"M8.12 8.12 12 12"}],["path",{"d":"M20 4 8.12 15.88"}],["circle",{"cx":"6","cy":"18","r":"3"}],["path",{"d":"M14.8 14.8 20 20"}]];
}

@Component({
  selector: "svg[lucideSearch]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideSearch extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"m21 21-4.34-4.34"}],["circle",{"cx":"11","cy":"11","r":"8"}]];
}

@Component({
  selector: "svg[lucideServer]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideServer extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["rect",{"width":"20","height":"8","x":"2","y":"2","rx":"2","ry":"2"}],["rect",{"width":"20","height":"8","x":"2","y":"14","rx":"2","ry":"2"}],["line",{"x1":"6","x2":"6.01","y1":"6","y2":"6"}],["line",{"x1":"6","x2":"6.01","y1":"18","y2":"18"}]];
}

@Component({
  selector: "svg[lucideShieldExclamationPoint], svg[lucideShieldAlert]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideShieldAlert extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"}],["path",{"d":"M12 8v4"}],["path",{"d":"M12 16h.01"}]];
}

@Component({
  selector: "svg[lucideSparkles], svg[lucideStars]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideSparkles extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"}],["path",{"d":"M20 2v4"}],["path",{"d":"M22 4h-4"}],["circle",{"cx":"4","cy":"20","r":"2"}]];
}

@Component({
  selector: "svg[lucideSun]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideSun extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["circle",{"cx":"12","cy":"12","r":"4"}],["path",{"d":"M12 2v2"}],["path",{"d":"M12 20v2"}],["path",{"d":"m4.93 4.93 1.41 1.41"}],["path",{"d":"m17.66 17.66 1.41 1.41"}],["path",{"d":"M2 12h2"}],["path",{"d":"M20 12h2"}],["path",{"d":"m6.34 17.66-1.41 1.41"}],["path",{"d":"m19.07 4.93-1.41 1.41"}]];
}

@Component({
  selector: "svg[lucideTrash], svg[lucideTrash2]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideTrash2 extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"M10 11v6"}],["path",{"d":"M14 11v6"}],["path",{"d":"M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"}],["path",{"d":"M3 6h18"}],["path",{"d":"M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"}]];
}

@Component({
  selector: "svg[lucideUndo2]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideUndo2 extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"M9 14 4 9l5-5"}],["path",{"d":"M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11"}]];
}

@Component({
  selector: "svg[lucideUpload]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideUpload extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"M12 3v12"}],["path",{"d":"m17 8-5-5-5 5"}],["path",{"d":"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"}]];
}

@Component({
  selector: "svg[lucideUserCheck]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideUserCheck extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"m16 11 2 2 4-4"}],["path",{"d":"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"}],["circle",{"cx":"9","cy":"7","r":"4"}]];
}

@Component({
  selector: "svg[lucideX]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideX extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["path",{"d":"M18 6 6 18"}],["path",{"d":"m6 6 12 12"}]];
}

@Component({
  selector: "svg[lucideCircleX], svg[lucideXCircle]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideXCircle extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["circle",{"cx":"12","cy":"12","r":"10"}],["path",{"d":"m15 9-6 6"}],["path",{"d":"m9 9 6 6"}]];
}

@Component({
  selector: "svg[lucideZoomIn]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideZoomIn extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["circle",{"cx":"11","cy":"11","r":"8"}],["line",{"x1":"21","x2":"16.65","y1":"21","y2":"16.65"}],["line",{"x1":"11","x2":"11","y1":"8","y2":"14"}],["line",{"x1":"8","x2":"14","y1":"11","y2":"11"}]];
}

@Component({
  selector: "svg[lucideZoomOut]",
  template: LUCIDE_ICON_TEMPLATE,
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: LUCIDE_HOST,
})
export class LucideZoomOut extends LucideLocalBase {
  readonly nodes: readonly SvgNode[] = [["circle",{"cx":"11","cy":"11","r":"8"}],["line",{"x1":"21","x2":"16.65","y1":"21","y2":"16.65"}],["line",{"x1":"8","x2":"14","y1":"11","y2":"11"}]];
}
