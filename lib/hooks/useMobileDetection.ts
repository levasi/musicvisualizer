import { useEffect, useState } from 'react'

/**
 * Hook to detect if the user is on a mobile device
 * @returns object with isMobile boolean and isHydrated boolean
 */
export function useMobileDetection(): { isMobile: boolean; isHydrated: boolean } {
  const [isMobile, setIsMobile] = useState(false)
  const [isHydrated, setIsHydrated] = useState(false)

  useEffect(() => {
    const checkMobile = () => {
      const userAgent = navigator.userAgent
      return /Android|iPhone|iPad|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(userAgent)
    }

    setIsMobile(checkMobile())
    setIsHydrated(true)
  }, [])

  return { isMobile, isHydrated }
}
