import _ from 'lodash'
import * as bitburner from "./NetscriptDefinitions";

export { };

declare global {
    const _: typeof _
    
    type NS = bitburner.NS
    type Server = bitburner.Server

    type AutocompleteConfig = [string, string | number | boolean | string[]][];

    interface AutocompleteData {
        servers: string[],
        txts: string[],
        scripts: string[],
        flags: (config: AutocompleteConfig) => any
    }
}
