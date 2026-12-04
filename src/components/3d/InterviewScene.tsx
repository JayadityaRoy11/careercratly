export function InterviewScene() {
  return (
    <mesh>
      <torusGeometry args={[0.9, 0.04, 12, 48]} />
      <meshStandardMaterial color="#2563eb" emissive="#1e3a8a" emissiveIntensity={0.35} />
    </mesh>
  )
}
