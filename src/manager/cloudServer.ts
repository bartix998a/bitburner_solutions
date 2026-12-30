import { UsableServer } from "@/manager/classes";
import { assert, isPowerOfTwo } from "../qol";
import { max } from "lodash";

export class CloudServer implements Server {
    hostname: string;
    ramUsed: number;
    maxRam: number;
    ip: string = "0.0.0.0";
    sshPortOpen = true;
    ftpPortOpen = true;
    smtpPortOpen = true;
    httpPortOpen = true;
    sqlPortOpen = true;
    hasAdminRights = true;
    cpuCores = 1;
    isConnectedTo = false;
    organizationName = "";
    purchasedByPlayer: boolean = true;
    numOpenPortsRequired = 5;
    openPortCount = 5;

    constructor(hostname: string, maxRam: number) {
        assert(Number.isInteger(maxRam) && (isPowerOfTwo(maxRam) || maxRam === 0))
        this.hostname = hostname;
        this.maxRam = maxRam
        this.ramUsed = 0
    }

}

export class UsableCloudSever extends UsableServer {
    constructor(hostname: string, maxRam: number, timestamp = 0) {
        super(new CloudServer(hostname, maxRam), timestamp);
    }

    /**
     * Upgrade server to a ram twice it's current amound. or create a server with 2 ram if maxRam = 0;
     * @param {NS} ns
     * @param budget maximum money spent
     * @returns boolean indicating if upgrade was succcesful
     */
    tryUpgrade(ns:NS, budget: number): boolean {
        let cost = 0;
        let upgrader;
        switch (this.maxRam) {
            case 0:
                cost = ns.cloud.getServerCost(2);
                upgrader = () => {ns.cloud.purchaseServer(this.hostname, 2)}
                break
            default:
                cost = ns.cloud.getServerUpgradeCost(this.hostname, 2 * this.maxRam)
                upgrader = () => {ns.cloud.upgradeServer(this.hostname, this.maxRam)}
                break
        }

        if (cost > budget) {return false;}

        upgrader()
        this.ramTimestamps.forEach((a) => {a.ramAvailable += this.maxRam})
        this.ramTimestampsBackup.forEach((a) => {a.ramAvailable += this.maxRam})
        this.maxRam *= 2;
        return true;
    }
}