import { DateWrapper, NSWrapper } from "./wrappers"
import { manage } from "./manager_improved"

export async function main(ns: NS) {
  const ns_wrapper = new NSWrapper(ns)
  Date = new DateWrapper(ns_wrapper)
  manage(ns_wrapper)
}