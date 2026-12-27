import { SRGBColorSpace, Texture, TextureLoader } from 'three'
import type { Kind } from '../core/types'

export type Art = Record<Kind | 'hero' | 'backdrop' | 'sword', Texture<HTMLImageElement>>

export function prepare<T extends Texture>(texture: T): T {
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export async function loadArt(progress: (amount: number) => void) {
  const urls = import.meta.glob<string>('../assets/art/*.webp', { eager: true, query: '?url', import: 'default' })
  const files = Object.entries(urls)
  const loader = new TextureLoader()
  const art = {} as Art
  let loaded = 0
  await Promise.all(files.map(async ([file, url]) => {
    const name = file.split('/').pop()!.split('.')[0] as keyof Art
    art[name] = prepare(await loader.loadAsync(url))
    progress(++loaded / files.length)
  }))
  return art
}
