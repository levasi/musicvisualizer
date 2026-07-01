import { useEffect, useState } from 'react'

/**
 * Hook to detect if the user is on a mobile device
 * @returns boolean indicating if the device is mobile
 */
export function useMobileDetection(): boolean {
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const checkMobile = () => {
      const userAgent = navigator.userAgent
      return /Android|iPhone|iPad|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(userAgent)
    }

    setIsMobile(checkMobile())
  }, [])

  return isMobile
}
