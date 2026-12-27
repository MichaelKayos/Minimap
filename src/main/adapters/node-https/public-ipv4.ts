import { BlockList, isIPv4 } from 'node:net'

const local = new BlockList()
for (const [address, bits] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 3]
] as const)
  local.addSubnet(address, bits)

/** Öffentliche IPv4-Ziele für externe Bilder und Workflow-Anfragen. */
export function publicIPv4(address: string) {
  return isIPv4(address) && !local.check(address)
}
