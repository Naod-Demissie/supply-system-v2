declare module "cal-heatmap" {
  export default class CalHeatmap {
    constructor();
    paint(options?: Record<string, unknown>, plugins?: unknown[]): Promise<unknown>;
    destroy(): Promise<unknown>;
    on(name: string, fn: (...args: unknown[]) => unknown): void;
  }
}

declare module "cal-heatmap/plugins/Tooltip" {
  export default class Tooltip {
    constructor();
  }
}
