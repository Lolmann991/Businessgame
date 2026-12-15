import { useMemo } from 'react'
import type { ThreeEvent } from '@react-three/fiber'
import { CanvasTexture, SRGBColorSpace } from 'three'
import { useUiStore } from '../store/uiStore'
import { vector3ToLatLon } from './coords'
import type { GeoData } from './geoData'
import { drawGermanyTexture, drawWorldTexture, GERMANY_BOX } from './mapTexture'
import { pickRegion } from './picking'

const D2R = Math.PI / 180
/** Ab so vielen Pixeln Mausbewegung gilt ein Klick als Drehen und wählt nichts aus. */
const DRAG_THRESHOLD_PX = 5

function makeTexture(canvas: HTMLCanvasElement): CanvasTexture {
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

/** Der Planet: Kugel mit Welt-Textur plus hochauflösendes Detailstück für Deutschland. */
export function Earth({ data }: { data: GeoData }) {
  const select = useUiStore((s) => s.select)
  const worldTexture = useMemo(() => makeTexture(drawWorldTexture(data)), [data])
  const germanyTexture = useMemo(() => makeTexture(drawGermanyTexture(data)), [data])
  const box = GERMANY_BOX

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > DRAG_THRESHOLD_PX) return
    e.stopPropagation()
    const { lat, lon } = vector3ToLatLon(e.point)
    select(pickRegion(data, lat, lon))
  }

  return (
    <group>
      <mesh onClick={onClick}>
        <sphereGeometry args={[1, 128, 64]} />
        <meshStandardMaterial map={worldTexture} roughness={0.95} metalness={0} />
      </mesh>
      <mesh renderOrder={1}>
        <sphereGeometry
          args={[
            1.0004,
            64,
            64,
            (box.lonMin + 180) * D2R,
            (box.lonMax - box.lonMin) * D2R,
            (90 - box.latMax) * D2R,
            (box.latMax - box.latMin) * D2R,
          ]}
        />
        <meshStandardMaterial
          map={germanyTexture}
          transparent
          depthWrite={false}
          roughness={0.95}
          polygonOffset
          polygonOffsetFactor={-2}
        />
      </mesh>
    </group>
  )
}
