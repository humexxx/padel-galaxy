import * as React from "react"
import { createPortal } from "react-dom"
import { Link, useNavigate } from "react-router"

import { BrandLogo } from "@/components/brand-logo"
import { ArrowBackIcon, CloseIcon, SearchIcon } from "@/components/icons"
import { AccountMenu } from "@/components/shell/account-menu"
import { useShell } from "@/components/shell/shell-context"
import { Button } from "@/components/ui/button"
import { useIsMobile } from "@/hooks/use-media-query"
import { cn } from "@/lib/utils"

type Search = {
  value: string
  onChange: (value: string) => void
  placeholder: string
  /** Only in the top bar from `sm` up: the phone keeps its normal app bar. */
  wideOnly?: boolean
  /** Enter, on a page whose results live somewhere else. */
  onSubmit?: (value: string) => void
}

type Props = {
  title: string
  /** The page shows its own title in the content; this one is only read aloud. */
  titleHidden?: boolean
  /** One short line of state under the title. Not a description of the page. */
  subtitle?: React.ReactNode
  /** Where the back arrow leads when there's no history to go back to. */
  back?: string
  /** Icon buttons and the overflow menu, at the end of the bar. */
  actions?: React.ReactNode
  /** The page is a list to search: the phone's app bar becomes the search
   *  bar, and from `sm` up it goes to the top, as in Drive or Contacts. */
  search?: Search
  /** Home on phones shows the brand instead of the page's title. */
  brand?: boolean
}

/**
 * A page's title and its actions. On phones it is the app bar itself; from
 * `sm` up the bar belongs to the app and this is a heading over the content.
 */
export function PageHeader({
  title,
  titleHidden,
  subtitle,
  back,
  actions,
  search,
  brand,
}: Props) {
  const shell = useShell()
  const isMobile = useIsMobile()
  const [searching, setSearching] = React.useState(false)
  // A field that goes away with the phone's layout never says it lost the focus.
  if (searching && !isMobile) setSearching(false)
  const showBack = back !== undefined && !shell?.topLevel

  React.useEffect(() => {
    document.title = `${title} · Padel Galaxy`
    return () => {
      document.title = "Padel Galaxy"
    }
  }, [title])

  if (isMobile) {
    const searchMode = searching || !!search?.value
    const bar = search && !search.wideOnly ? (
      <div className={cn(
          "flex w-full items-center",
          searchMode ? "px-3" : showBack ? "px-1" : "pr-1 pl-4",
        )}
      >
        <h1 id="page-title" className="sr-only">{title}</h1>
        {showBack && !searchMode && <BackButton to={back} />}
        <SearchBar
          {...search}
          onFocusChange={setSearching}
          onLeave={searchMode ? () => search.onChange("") : undefined}
        />
        {!searchMode && actions}
        {!searchMode && !showBack && <AccountMenu />}
      </div>
    ) : (
      <div className="flex w-full min-w-0 items-center pr-1 pl-1">
        {showBack && <BackButton to={back} />}
        <div className={cn("min-w-0 flex-1", !showBack && "pl-3")}>
          {brand ? (
            <>
              <h1 id="page-title" className="sr-only">{title}</h1>
              <BrandLogo />
            </>
          ) : (
            <>
              <h1
                id="page-title"
                className={cn(
                  "truncate text-[1.375rem] leading-7 font-normal transition-opacity duration-150",
                  titleHidden && "opacity-0",
                )}
              >
                {title}
              </h1>
              {subtitle && !titleHidden && (
                <p className="truncate text-xs leading-4 text-muted-foreground">{subtitle}</p>
              )}
            </>
          )}
        </div>
        {actions}
        {!showBack && <AccountMenu />}
      </div>
    )
    if (!shell) return bar
    return shell.header && createPortal(bar, shell.header)
  }

  return (
    <>
      {search &&
        (shell?.header ? (
          createPortal(<SearchBar {...search} className="max-w-[45rem]" />, shell.header)
        ) : (
          <SearchBar {...search} />
        ))}
      {titleHidden && !showBack && !actions ? (
        <h1 id="page-title" className="sr-only">{title}</h1>
      ) : (
        <div className="relative flex min-h-12 items-center gap-2">
          {showBack && <BackButton to={back} className="-ml-3" />}
          <div className="min-w-0 flex-1">
            <h1
              id="page-title"
              className={
                titleHidden ? "sr-only" : "truncate text-[1.75rem] leading-9 font-normal"
              }
            >
              {title}
            </h1>
            {subtitle && !titleHidden && (
              <p className="truncate text-sm text-muted-foreground">{subtitle}</p>
            )}
          </div>
          {actions}
        </div>
      )}
    </>
  )
}

function BackButton({ to, className }: { to: string; className?: string }) {
  const navigate = useNavigate()
  return (
    <Button asChild variant="ghost" size="icon" className={cn("size-12", className)}>
      <Link
        to={to}
        aria-label="Volver"
        onClick={(e) => {
          // Back to wherever the user came from, at the scroll position they
          // left. React Router numbers its history entries from zero.
          const { idx } = (window.history.state ?? {}) as { idx?: number }
          if (!idx || e.metaKey || e.ctrlKey || e.shiftKey) return
          e.preventDefault()
          navigate(-1)
        }}
      >
        <ArrowBackIcon />
      </Link>
    </Button>
  )
}

type SearchBarProps = Search & {
  className?: string
  onFocusChange?: (focused: boolean) => void
  /** On phones, while searching: the arrow that puts the search away. */
  onLeave?: () => void
}

function SearchBar({
  value,
  onChange,
  placeholder,
  onSubmit,
  className,
  onFocusChange,
  onLeave,
}: SearchBarProps) {
  const inputRef = React.useRef<HTMLInputElement>(null)
  return (
    <search
      className={cn(
        "group/search relative isolate flex h-14 w-full min-w-0 flex-1 items-center sm:h-12",
        onLeave ? "pl-1" : "pl-4",
        value ? "pr-1" : "pr-4",
        className,
      )}
      onFocus={() => onFocusChange?.(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) onFocusChange?.(false)
      }}
      onClick={(e) => {
        if (!(e.target as Element).closest("button")) inputRef.current?.focus()
      }}
    >
      {/* A layer of its own: iOS paints the status bar with the background of
          whatever it finds at the top edge, and with the colour on the field
          itself it would take this one instead of the header's. */}
      <span
        aria-hidden
        className="absolute inset-0 -z-10 rounded-full bg-muted transition-[background-color,box-shadow] max-sm:group-data-[scrolled]/shell:bg-surface-bright sm:group-focus-within/search:bg-card sm:group-focus-within/search:shadow-elevation-1"
      />
      {onLeave ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="-mr-3"
          aria-label="Salir de la búsqueda"
          // With nothing typed the arrow is there only while the field has
          // the focus: losing it to the press would take the arrow away
          // before the click.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            onLeave()
            inputRef.current?.blur()
            onFocusChange?.(false)
          }}
        >
          <ArrowBackIcon />
        </Button>
      ) : (
        <SearchIcon className="shrink-0 text-muted-foreground" />
      )}
      <input
        ref={inputRef}
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || e.nativeEvent.isComposing) return
          onSubmit?.(value)
          if (document.documentElement.dataset.keyboard === "open") e.currentTarget.blur()
        }}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-full min-w-0 flex-1 appearance-none bg-transparent px-4 text-base outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="sm:size-10"
          aria-label="Borrar búsqueda"
          onClick={() => {
            onChange("")
            inputRef.current?.focus()
          }}
        >
          <CloseIcon />
        </Button>
      )}
    </search>
  )
}
