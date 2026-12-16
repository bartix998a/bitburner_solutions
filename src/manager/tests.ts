import { DateWrapper, NSWrapper } from "./wrappers"
import { manage } from "./manager_improved"

export async function main(ns: NS) {
  manage(new NSWrapper(ns), new DateWrapper(ns))
}