import type { ReceiptLine } from './receipt';

export interface PrintJob {
  receipt: ReceiptLine[];
  paperWidthMm: 58 | 80;
}

/** A Bluetooth implementation will satisfy this same interface. */
export interface Printer {
  readonly isMock: boolean;
  print(job: PrintJob): Promise<void>;
}

/** Remembers jobs and prints nothing. */
export class MockPrinter implements Printer {
  readonly isMock = true;
  readonly jobs: PrintJob[] = [];

  async print(job: PrintJob): Promise<void> {
    if (!job.receipt.length) throw new Error('Nothing to print');
    this.jobs.push(job);
  }
}

export const printer: Printer = new MockPrinter();
