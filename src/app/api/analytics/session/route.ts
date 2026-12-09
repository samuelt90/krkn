export async function POST(request: Request) {
  const url = process.env.EXHIBA_API_URL;
  const key = process.env.EXHIBA_INGEST_KEY;

  if (!url || !key) {
    return Response.json(
      { error: "Exhiba no configurado" },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();

    const response = await fetch(
      `${url}/api/web/sessions`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify(body),
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      }
    );

    return Response.json(await response.json(), {
      status: response.status,
    });
  } catch {
    return Response.json(
      { error: "Error de conexión con Exhiba" },
      { status: 502 }
    );
  }
}