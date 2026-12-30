import { assert, assertDefined } from "../qol"

export const WINDOW_SIZE = 50;
export const HACK_PORTION = 0.8;


export enum ServerState {
  SecurityNotPrepared,
  GrowthNotSetUp,
  ReadyForCycle
}

export enum WorkingProcessType {
  grow = 'grow',
  hack = 'hack',
  weaken = 'weaken'
}

class RamTimestamp {
  timestamp: number;
  ramAvailable: number;

  constructor(timestamp: number, ramAvailable: number) {
    this.timestamp = timestamp;
    this.ramAvailable = ramAvailable;
  }
}

export interface UsableServer extends Server {
  ramTimestamps: RamTimestamp[];
}

export class UsableServer implements UsableServer {
  ramTimestamps: RamTimestamp[];
  protected ramTimestampsBackup: RamTimestamp[];

  constructor(a: Server, timestamp: number) {
    Object.assign(this, a);
    this.ramTimestamps = [new RamTimestamp(timestamp, 2 * Math.floor((a.maxRam - a.ramUsed) / 2))]
    this.ramTimestampsBackup = structuredClone(this.ramTimestamps);
  }

  /**
   * When it's called `restore` restores to current state untill anothe `update` is called.
   */
  update(): void {
    this.ramTimestampsBackup = structuredClone(this.ramTimestamps);
  }

  /**
   * Stops tracking hacks after the current time slot
   */
  restore(): void {
    this.ramTimestamps = structuredClone(this.ramTimestampsBackup)
  }
  /**
   * Reserves RAM startign in window t1 ending at window t2, (interval [t1,t2)]).
   * @param t1 - start time
   * @param t2 - end time 
   * @param ram_amount - amount of ram to be reserved
   */
  updateRam(t1: number, t2: number, ram_amount: number): void {
    assert(Number.isInteger(t1) && t1 % 50 === 0, `updateRam: start time ${t1} inccorrect`);
    assert(Number.isInteger(t2) && t2 % 50 === 0, `updateRam: start time ${t2} inccorrect`);
    assert(Number.isInteger(ram_amount), `updateRam: ram amount ${ram_amount} inccorrect`)

    // Can do binsearch, as they are sorted
    let t1_idx = this.ramTimestamps.findLastIndex((a) => a.timestamp < t1) + 1;
    let t2_idx = this.ramTimestamps.findLastIndex((a) => a.timestamp < t2) + 1;

    const addextra = (tx: number, tx_idx: number) => {
      if (tx_idx >= this.ramTimestamps.length || this.ramTimestamps[tx_idx].timestamp !== tx) {
        this.ramTimestamps.push(new RamTimestamp(tx, this.ramTimestamps[tx_idx - 1].ramAvailable))
      }
    }

    addextra(t1, t1_idx)
    addextra(t2, t2_idx)

    this.ramTimestamps.sort((a, b) => a.timestamp - b.timestamp)

    // these will be the exact positions of relevant timestamps
    t1_idx = this.ramTimestamps.findLastIndex((a) => a.timestamp < t1) + 1;
    t2_idx = this.ramTimestamps.findLastIndex((a) => a.timestamp < t2) + 1;

    this.ramTimestamps
      .filter((a, idx) => t1_idx <= idx && idx < t2_idx)
      .forEach((tx) => {
        assert(tx.ramAvailable >= ram_amount,
          `UpdateRam: not enough ram to assign on server ${this.hostname} ram ${tx.ramAvailable} to be reserved ${ram_amount}`); tx.ramAvailable -= ram_amount
      })
  }

  /**
   * Remove timestamps that start after the time window pointed to by `now`. calls update.
   * @param now the time window
   */
  removeOutdated(now: number): void {
    this.ramTimestamps = this.ramTimestamps.filter((a, idx) => idx === this.ramTimestamps.length - 1 || this.ramTimestamps[idx + 1].timestamp >= now)
    this.update()
  }
}

export interface HackableServer extends Server {
  score: number;
  hackingThreads: number;
  growingThreads: number;
  weakeningThreads: number;
  state: ServerState;
  moneyAvailable: number;
  moneyMax: number;
  hackDifficulty: number;
  minDifficulty: number;
  plannedHacks: Array<[start: number, end: number]>;
  plannedHacksToConcat: Array<[start: number, end: number]>;
  plannedStarts: Array<[start: number, end: number]>;
  plannedStartsToConcat: Array<[start: number, end: number]>;
  stateCheck: number;

}

export class HackableServer implements HackableServer {
  score: number;
  hackingThreads: number;
  growingThreads: number;
  weakeningThreads: number;
  state: ServerState;
  moneyAvailable: number;
  moneyMax: number;
  hackDifficulty: number;
  minDifficulty: number;
  plannedHacks: Array<[start: number, end: number]>;
  plannedHacksToConcat: Array<[start: number, end: number]> = [];
  plannedStarts: Array<[start: number, end: number]>;
  plannedStartsToConcat: Array<[start: number, end: number]> = [];
  stateCheck: number;

  constructor(score: number, hacking_threads: number, growing_threads: number,
    weakening_threads: number, server: Server, state: ServerState) {

    Object.assign(this, server);
    assertDefined(server.moneyAvailable)
    this.moneyAvailable = server.moneyAvailable;
    assertDefined(server.moneyMax)
    this.moneyMax = server.moneyMax;
    assertDefined(server.hackDifficulty);
    this.hackDifficulty = server.hackDifficulty;
    assertDefined(server.minDifficulty);
    this.minDifficulty = server.minDifficulty;
    this.stateCheck = Number.MAX_SAFE_INTEGER - 1;

    this.score = score;
    this.hackingThreads = hacking_threads;
    this.growingThreads = growing_threads;
    this.weakeningThreads = weakening_threads;
    this.state = state;
    // this.workingThreads = new Map<number, WorkingProcessInfo>();
    this.plannedHacks = new Array<[number, number]>();
    this.plannedStarts = new Array<[number, number]>();
  }


  /**
   * Checks if a hack end or start slot is available (if at the pointed slot the difficulty is minimal, money is maximal 
   * and if it's an end slot, no ther processes reserved the slot) 
   * @param end_slot true if the slot checked is an end slot
   * @param times times for which to check
   * @returns boolean indicating if the slot is available
   */
  check_slot(end_slot: boolean, ...times: number[]): boolean {
    for (let i = 0; i < times.length; i++) {
      if (this.plannedHacks.find((a) => a[0] <= times[i] && times[i] < a[1]) !== undefined ||
        this.plannedHacksToConcat.find((a) => a[0] <= times[i] && times[i] < a[1]) !== undefined ||
        (end_slot && this.plannedStarts.find((a) => a[0] <= times[i] && times[i] < a[1]) !== undefined) ||
        (end_slot && this.plannedStartsToConcat.find((a) => a[0] <= times[i] && times[i] < a[1]) !== undefined)) {
        return false;
      }
    }
    return true;
  }

  /**
   * Reserves a hack slot starting at a time pointed to by `slot`
   * @param slot the slot start time
   */
  addHack(slot: number): void {
    this.plannedHacksToConcat.push([slot, slot + WINDOW_SIZE]);
  }

  /**
   * Reserves a start slot starting at a time pointed to by `slot`
   * @param slot the slot start time
   */
  addStart(slot: number): void {
    this.plannedStartsToConcat.push([slot, slot + WINDOW_SIZE]);
  }

  /**
   * When it's called `restore` restores to current state untill anothe `update` is called.
   */
  update(): void {
    this.plannedHacks.push(...this.plannedHacksToConcat);
    this.plannedStarts.push(...this.plannedStartsToConcat);
    this.plannedHacks.sort();
    this.plannedStarts.sort();
    this.plannedHacksToConcat = [];
    this.plannedStartsToConcat = [];
  }

  /**
   * Restores to the last update.
   */
  restore(): void {
    this.plannedHacksToConcat = [];
    this.plannedStartsToConcat = [];
  }

  /**
   * Stops tracking hacks after the current time slot
   * @param now current time slot
   */
  removeOutdated(now: number): void {
    this.plannedHacks = this.plannedHacks.filter((a) => a[1] >= now)
    this.plannedStarts = this.plannedStarts.filter((a) => a[1] >= now)
  }

  checkDiffculty(server: Server) {
    assertDefined(server.hackDifficulty)
    assert(server.hackDifficulty === server.minDifficulty, `updateState: hack difficulty ${server.hackDifficulty} 
          not matching min difficulty ${server.minDifficulty} on server ${server.hostname}`)
    this.hackDifficulty = this.minDifficulty;
  }

  checkMoney(server: Server) {
    assertDefined(server.moneyAvailable)
    assertDefined(server.moneyMax)
    assert(server.moneyAvailable === server.moneyMax, `udapteState: money available ${server.moneyAvailable} not matching
          maximum money ${server.moneyMax} on server ${server.hostname}`)
    this.moneyAvailable = this.moneyMax;
  }

  /**
   * Checks if the preparation for next state has ended correctly and updates state.
   * @param NS - netscript
   */
  updateState(ns: NS): void {
    const server = ns.getServer(this.hostname);
    try {
      switch (this.state) {
        case ServerState.ReadyForCycle:
        case ServerState.GrowthNotSetUp:
          this.checkDiffculty(server)
          this.checkMoney(server)
          this.state = ServerState.ReadyForCycle
          break

        case ServerState.SecurityNotPrepared:
          this.checkDiffculty(server);
          this.state = ServerState.GrowthNotSetUp;
          break
      }
    }
    catch (error) {
      if (error instanceof Error) {
        error.message += ` state ${this.state}`
      }
      throw error
    }
    this.stateCheck = Number.MAX_SAFE_INTEGER - 1;
  }
}