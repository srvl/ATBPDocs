import { useMDXComponents as getDocsMDXComponents } from 'nextra-theme-docs'
import { Stock, StockTime } from './components/Stock'

const docsComponents = getDocsMDXComponents()
const DocsWrapper = docsComponents.wrapper
const H1 = docsComponents.h1

// Pages keep their title in front matter only, so without this the HTML has no <h1> for crawlers.
// The home page draws its own heading in <Landing />.
function Wrapper({ children, metadata, ...rest }) {
  const title = metadata?.filePath !== 'content/index.mdx' && metadata?.title
  return (
    <DocsWrapper metadata={metadata} {...rest}>
      {title && <H1>{title}</H1>}
      {children}
    </DocsWrapper>
  )
}

export function useMDXComponents(components) {
  // Stock / StockTime: the live stock badges on the plan pages (scripts/stock.mjs writes them).
  return { ...docsComponents, Stock, StockTime, wrapper: Wrapper, ...components }
}
