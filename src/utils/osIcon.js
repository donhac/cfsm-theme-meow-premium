const OS_CONFIGS = [
  { name: 'AlmaLinux', image: 'os-alma.svg', keywords: ['alma', 'almalinux'] },
  { name: 'Alpine', image: 'os-alpine.webp', keywords: ['alpine'] },
  { name: 'CentOS', image: 'os-centos.svg', keywords: ['centos', 'cent os'] },
  { name: 'Debian', image: 'os-debian.svg', keywords: ['debian', 'deb'] },
  { name: 'Ubuntu', image: 'os-ubuntu.svg', keywords: ['ubuntu', 'elementary'] },
  { name: 'macOS', image: 'os-macos.svg', keywords: ['macos', 'mac os', 'darwin', 'os x'] },
  { name: 'Windows', image: 'os-windows.svg', keywords: ['windows', 'win32', 'win64', 'win10', 'win11', 'microsoft'] },
  { name: 'Arch', image: 'os-arch.svg', keywords: ['arch', 'archlinux'] },
  { name: 'Kali', image: 'os-kail.svg', keywords: ['kali', 'kail'] },
  { name: 'iStoreOS', image: 'os-istore.png', keywords: ['istore'] },
  { name: 'OpenWrt', image: 'os-openwrt.svg', keywords: ['openwrt', 'immortalwrt'] },
  { name: 'NixOS', image: 'os-nix.svg', keywords: ['nixos', 'nix'] },
  { name: 'Rocky', image: 'os-rocky.svg', keywords: ['rocky'] },
  { name: 'Fedora', image: 'os-fedora.svg', keywords: ['fedora'] },
  { name: 'openSUSE', image: 'os-openSUSE.svg', keywords: ['opensuse', 'suse'] },
  { name: 'Gentoo', image: 'os-gentoo.svg', keywords: ['gentoo'] },
  { name: 'Red Hat', image: 'os-redhat.svg', keywords: ['redhat', 'rhel', 'red hat'] },
  { name: 'Linux Mint', image: 'os-mint.svg', keywords: ['mint'] },
  { name: 'Manjaro', image: 'os-manjaro-.svg', keywords: ['manjaro'] },
  { name: 'Armbian', image: 'os-armbian.png', keywords: ['armbian', 'armbox'] },
  { name: 'Synology', image: 'os-synology.ico', keywords: ['synology', 'dsm'] },
  { name: 'Proxmox', image: 'os-proxmox.ico', keywords: ['proxmox', 'pve'] },
  { name: 'Alibaba', image: 'os-alibaba.svg', keywords: ['alibaba', 'aliyun', 'alinux', 'anolis'] },
  { name: 'OpenCloudOS', image: 'os-opencloud.svg', keywords: ['opencloud'] },
  { name: 'Oracle', image: 'os-oracle.svg', keywords: ['oracle'] }
]

export function getOsIconUrl(osString) {
  const lower = String(osString || '').toLowerCase()
  const hit = OS_CONFIGS.find((c) => c.keywords.some((k) => lower.includes(k)))
  return `/os-icons/${hit ? hit.image : 'os-unknown.svg'}`
}

export function getOsShortName(osString) {
  const lower = String(osString || '').toLowerCase()
  const hit = OS_CONFIGS.find((c) => c.keywords.some((k) => lower.includes(k)))
  if (hit) return hit.name
  const raw = String(osString || '').trim()
  return raw ? raw.split(/[\s/]/)[0] : 'Linux'
}
