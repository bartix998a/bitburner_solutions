import lodash from 'lodash';
import * as bitburner from './NetscriptDefinitions';

export {};

declare global {
  type NS = bitburner.NS;
  type Server = bitburner.Server;
  type ScriptArg = bitburner.ScriptArg;
  type RunOptions = bitburner.RunOptions
  type AutocompleteConfig = [string, string | number | boolean | string[]][];
  type Cloud = bitburner.Cloud

  interface AutocompleteData {
    servers: string[];
    txts: string[];
    scripts: string[];
    flags: (config: AutocompleteConfig) => unknown; // 'unknown' is safer than 'any'
  }
}
