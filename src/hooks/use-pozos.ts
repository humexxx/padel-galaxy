import * as React from "react"
import { toast } from "sonner"

import { useAuth } from "@/contexts/auth-context"
import {
  onLateRescue,
  savePozoChanges,
  ScheduleConflictError,
  subscribeActivePozos,
  subscribeAllPozos,
  subscribeParticipantPozos,
  subscribePozo,
  subscribeUserPozos,
} from "@/lib/storage"
import { stampSchedule } from "@/lib/pozo/codec"
import type { Pozo } from "@/lib/pozo/types"

/**
 * `activeOnly` is a hint, not a filter: it only narrows the super-admin's
 * system-wide query. Callers that care still check `status` themselves.
 * `complete` is for pages that say how many there are: that same query would
 * start with only the active ones, which the navigation keeps in memory.
 */
export function usePozos({
  activeOnly = false,
  complete = false,
}: { activeOnly?: boolean; complete?: boolean } = {}) {
  const { user, isSuperAdmin } = useAuth()
  const [pozos, setPozos] = React.useState<Pozo[]>([])
  const [hydrated, setHydrated] = React.useState(false)
  const [known, setKnown] = React.useState(false)

  React.useEffect(() => {
    if (!user) {
      setPozos([])
      setHydrated(true)
      return
    }
    setHydrated(false)

    // Super-admin sees every pozo in the system — single broad query, no
    // need to also pull "participant" pozos since `all` already covers them.
    if (isSuperAdmin) {
      const subscribe = activeOnly ? subscribeActivePozos : subscribeAllPozos
      return subscribe(
        (list, known = true) => {
          setPozos(list)
          setKnown(known)
          setHydrated(true)
        },
        (err) => {
          console.error("usePozos subscription error:", err)
          setKnown(false)
          setHydrated(true)
        },
        { complete },
      )
    }

    // Everyone else gets the union of "pozos I own" + "pozos I'm a linked
    // player in". Merged by id (deduped — owner can also be a participant)
    // and sorted desc by createdAt to preserve the original ordering.
    let owned: Pozo[] = []
    let participant: Pozo[] = []
    let ownedReady = false
    let participantReady = false
    let ownedKnown = false
    let participantKnown = false
    const flush = () => {
      const byId = new Map<string, Pozo>()
      for (const p of owned) byId.set(p.id, p)
      for (const p of participant) if (!byId.has(p.id)) byId.set(p.id, p)
      const merged = [...byId.values()].sort(
        (a, b) => b.createdAt - a.createdAt,
      )
      setPozos(merged)
      setKnown(ownedKnown && participantKnown)
      if (ownedReady && participantReady) setHydrated(true)
    }
    const unsubOwned = subscribeUserPozos(
      user.uid,
      (list, known = true) => {
        owned = list
        ownedKnown = known
        ownedReady = true
        flush()
      },
      (err) => {
        // Don't hang hydration if the owner query fails — show whatever
        // the participant query gave us.
        console.error("subscribeUserPozos failed:", err)
        ownedKnown = false
        ownedReady = true
        flush()
      },
    )
    const unsubParticipant = subscribeParticipantPozos(
      user.uid,
      (list, known = true) => {
        participant = list
        participantKnown = known
        participantReady = true
        flush()
      },
      (err) => {
        // Same idea: if the composite index is still building or the
        // query is denied, log it and treat the participant set as empty
        // so the empty-state hint can still render.
        console.error("subscribeParticipantPozos failed:", err)
        participantKnown = false
        participantReady = true
        flush()
      },
    )
    return () => {
      unsubOwned()
      unsubParticipant()
    }
  }, [user, isSuperAdmin, activeOnly, complete])

  // Empty, but not because there are none: they couldn't be read.
  const unavailable = Boolean(user) && hydrated && !known && pozos.length === 0

  return { pozos, hydrated, known, unavailable }
}

function conflictDescription({
  recovered,
  lost,
  differing,
  unchecked,
  reason,
}: Pick<ScheduleConflictError, "recovered" | "lost" | "differing" | "unchecked" | "reason">): string {
  if (reason === "unverified") {
    return "Sin conexión no pudimos confirmarlo. Cuando vuelva la conexión vas a ver la ronda que quedó guardada; si cargaste resultados en esta, revisalos."
  }
  const parts = [
    reason === "finished"
      ? "Ahora ves los resultados finales."
      : reason === "changed"
        ? "Ahora ves el cronograma actual."
        : "Ahora ves su ronda.",
  ]
  if (unchecked) {
    parts.push("Sin conexión no pudimos revisar los resultados que cargaste en tu ronda: fijate que estén y cargá los que falten.")
    return parts.join(" ")
  }
  if (recovered > 0) {
    parts.push(
      recovered === 1
        ? "Pasamos 1 resultado que cargaste al mismo partido."
        : `Pasamos ${recovered} resultados que cargaste a los mismos partidos.`,
    )
  }
  if (differing > 0) {
    parts.push(
      differing === 1
        ? "1 partido ya tenía otro resultado cargado desde el otro celular: revisá cuál es el correcto."
        : `${differing} partidos ya tenían otro resultado cargado desde el otro celular: revisá cuáles son los correctos.`,
    )
  }
  if (lost > 0 && reason === "finished") {
    parts.push(
      lost === 1
        ? "1 resultado de la ronda que no se guardó quedó afuera del pozo cerrado."
        : `${lost} resultados de la ronda que no se guardó quedaron afuera del pozo cerrado.`,
    )
  } else if (lost > 0) {
    parts.push(
      lost === 1
        ? "1 resultado era de un partido que no está en su ronda: cargalo en el partido que corresponda."
        : `${lost} resultados eran de partidos que no están en su ronda: cargalos en los partidos que correspondan.`,
    )
  }
  return parts.join(" ")
}

export function usePozo(id: string | undefined) {
  const { user } = useAuth()
  const [pozo, setPozo] = React.useState<Pozo | null>(null)
  const [hydrated, setHydrated] = React.useState(false)
  // There may be one, but it couldn't be read.
  const [unavailable, setUnavailable] = React.useState(false)
  // Always-fresh ref to the latest pozo. `update()` reads from here instead
  // of closing over `pozo`, so two near-simultaneous saves (e.g. debounced
  // MatchCard writes from different cards) both see the merged-latest state
  // and don't clobber each other. Without this, the second `updater` would
  // run against a stale base and the first edit would be lost on save.
  const pozoRef = React.useRef<Pozo | null>(null)

  React.useEffect(() => {
    if (!id || !user) {
      setPozo(null)
      pozoRef.current = null
      setHydrated(true)
      return
    }
    setHydrated(false)
    let seen = false
    const unsub = subscribePozo(
      id,
      (p, known = true) => {
        seen ||= p !== null
        setUnavailable(!known && !seen)
        pozoRef.current = p
        setPozo(p)
        setHydrated(true)
      },
      (err) => {
        // Denied (not yours, or deleted) reads as "not found" rather than
        // leaving the page on its loading state forever.
        console.error("usePozo subscription error:", err)
        setUnavailable(false)
        pozoRef.current = null
        setPozo(null)
        setHydrated(true)
      },
    )
    return unsub
  }, [id, user])

  // A rescue that had to wait for the connection reports when it's done.
  React.useEffect(() => {
    if (!id) return
    const stop = onLateRescue((pozoId, result, wasUnverified) => {
      if (pozoId !== id) return
      if (result.recovered + result.lost + result.differing === 0) {
        if (wasUnverified) toast.success("Ya se pudo confirmar la ronda: no se perdió nada")
        return
      }
      toast.info("Revisamos los resultados de la ronda que no se guardó", {
        description: conflictDescription({ ...result, unchecked: false, reason: "advanced" })
          .replace(/^Ahora ves su ronda\. /, ""),
        duration: 10_000,
      })
    })
    return () => {
      stop()
    }
  }, [id])

  // Dep-less callback: the ref makes `pozo` accessible without making the
  // function identity change every Firestore push. Stable identity also means
  // child components that depend on this callback (e.g. PozoView → MatchCard)
  // don't re-render just because the parent's pozo state ticked.
  const update = React.useCallback((updater: (current: Pozo) => Pozo) => {
    const latest = pozoRef.current
    if (!latest) return
    const next = stampSchedule(latest, updater(latest))
    if (next === latest) return
    pozoRef.current = next
    // Shown right away rather than on Firestore's echo, so a score card
    // that just flushed its input re-renders with that same value.
    setPozo(next)
    // Only the changed fields are written, so a result another phone saved
    // in the meantime survives. Offline the write waits in the queue; a
    // rejection means the server refused it, which the user needs to know.
    savePozoChanges(latest, next).catch((err) => {
      if (err instanceof ScheduleConflictError) {
        if (err.silent) return
        toast.warning(
          err.reason === "finished"
            ? "Otro celular cerró el pozo"
            : err.reason === "unverified"
              ? "No se pudo pasar de ronda"
              : err.reason === "changed"
                ? "El cronograma del pozo cambió"
                : "Otro celular ya había pasado de ronda",
          {
            description: conflictDescription(err),
            duration: 10_000,
          },
        )
        return
      }
      console.error("savePozoChanges failed:", err)
      toast.error("No se pudo guardar el cambio en el pozo")
    })
  }, [])

  return { pozo, hydrated, unavailable, update }
}
