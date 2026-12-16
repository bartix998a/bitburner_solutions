import { WINDOW_SIZE } from "./classes"

function getRandomInt(max: number) {
  return Math.floor(Math.random() * max);
}

export type DateWrapper = DateConstructor

export class DateWrapper implements DateWrapper {
  current_time = 0;
  ns: NS;

  constructor(ns: NS) {
    this.ns = ns;
  }

  now() : number {
    const result = (this.current_time - 1) * (WINDOW_SIZE / 2) + getRandomInt((WINDOW_SIZE / 2) - 1)
    this.current_time++;
    this.ns.print("Percieved time " + String(result))
    return result;
  }
}

export type NSWrapper = NS

export class NSWrapper implements NSWrapper {
  private moneyProportion: number;

  constructor(ns: NS, proportion = 1) {
    Object.assign(this, ns);
    this.moneyProportion = proportion

    this.getServer = (host? :string) => {
      const server = ns.getServer(host);
      server.moneyAvailable = server.moneyMax !== undefined ? this.moneyProportion * server.moneyMax : undefined
      return server;
    }

    this.sleep = (millis?) => {
      ns.print("sleeping " + (String(millis) ?? "0"))
      return new Promise(() => {return true});
    }

    this.exec = (script: string, host: string, threadOrOptions?: number | RunOptions, ...args: ScriptArg[]) => {
      ns.print("Creating " + script + " on host " + host);
      ns.print("threads " + String(threadOrOptions))
      ns.print("Args " + args.map((a) => String(a)).reduce((a,b) => a + " " + b))
      return 0;
    }
  }
}