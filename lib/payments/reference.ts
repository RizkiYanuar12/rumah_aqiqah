export function buatReferenceGateway(orderId: number | string): string {
  const hex = crypto.randomUUID().replaceAll('-', '').slice(0, 8).toUpperCase()
  return `RAQ${orderId}${hex}`
}
