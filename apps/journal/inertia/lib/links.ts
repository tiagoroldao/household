/** Opening an hh:// link: the hub finds the app and redirects to the record's page */
export function openLinkUrl(hubUrl: string, uri: string) {
  return `${hubUrl}/links/open?uri=${encodeURIComponent(uri)}`
}
