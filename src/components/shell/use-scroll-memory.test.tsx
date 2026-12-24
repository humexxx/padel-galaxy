// @vitest-environment jsdom
import * as React from "react"
import { fireEvent, render, screen } from "@testing-library/react"
import { MemoryRouter, Route, Routes, useNavigate, useSearchParams } from "react-router"
import { expect, it } from "vitest"

import { useScrollMemory } from "./use-scroll-memory"

function Frame() {
  const ref = React.useRef<HTMLElement>(null)
  useScrollMemory(ref)
  return (
    <main ref={ref}>
      <Routes>
        <Route path="/lista" element={<List />} />
        <Route path="/detalle" element={<Detail />} />
      </Routes>
    </main>
  )
}

function List() {
  const navigate = useNavigate()
  const [, setParams] = useSearchParams()
  return (
    <>
      <button onClick={() => setParams({ filtro: "1" }, { replace: true })}>filtrar</button>
      <button onClick={() => navigate("/detalle")}>abrir</button>
    </>
  )
}

function Detail() {
  const navigate = useNavigate()
  return <button onClick={() => navigate(-1)}>volver</button>
}

function setup() {
  render(
    <MemoryRouter initialEntries={["/lista"]}>
      <Frame />
    </MemoryRouter>,
  )
  const main = screen.getByRole("main")
  return {
    main,
    press: (name: string) => fireEvent.click(screen.getByRole("button", { name })),
    scrollTo: (top: number) => {
      main.scrollTop = top
      fireEvent.scroll(main)
    },
  }
}

it("starts a new page at the top and returns to where the last one was left", () => {
  const { main, press, scrollTo } = setup()
  scrollTo(300)
  press("abrir")
  expect(main.scrollTop).toBe(0)
  scrollTo(80)
  press("volver")
  expect(main.scrollTop).toBe(300)
})

it("stays in place when a filter changes, and also remembers that place", () => {
  const { main, press, scrollTo } = setup()
  scrollTo(300)
  press("filtrar")
  expect(main.scrollTop).toBe(300)
  press("abrir")
  press("volver")
  expect(main.scrollTop).toBe(300)
})
