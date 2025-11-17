// functions/encurtar.js

exports.handler = async (event) => {
  try {
    if (event.httpMethod !== "POST") {
      return { statusCode: 405, body: JSON.stringify({ error: "Use POST" }) };
    }

    let payload;
    try {
      payload = JSON.parse(event.body || "{}");
    } catch {
      return { statusCode: 400, body: JSON.stringify({ error: "JSON inválido" }) };
    }

    const longUrlRaw = (payload.url || "").trim();
    const domain = payload.domain;
    const documentValue = (payload.document || "").trim();

    if (!longUrlRaw) {
      return { statusCode: 400, body: JSON.stringify({ error: "URL é obrigatória" }) };
    }

    let longUrl;
    try {
      const u = new URL(longUrlRaw);
      u.searchParams.set("utm_source", "CarrinhoFadinha");
      if (documentValue) {
        const safe = documentValue.replace(/\s+/g, "").slice(0, 100);
        u.searchParams.set("utm_medium", safe);
      }
      longUrl = u.toString();
    } catch {
      const safeDoc = documentValue ? encodeURIComponent(documentValue.replace(/\s+/g, "").slice(0, 100)) : null;
      longUrl = longUrlRaw + (longUrlRaw.includes("?") ? "&" : "?") +
        `utm_source=CarrinhoFadinha` + (safeDoc ? `&utm_medium=${safeDoc}` : "");
    }

    const token = process.env.BITLY_ACCESS_TOKEN || process.env.BITLY_TOKEN;
    if (!token) {
      return { statusCode: 500, body: JSON.stringify({ error: "BITLY_ACCESS_TOKEN não configurado" }) };
    }

    // 🔥 DEFINE o título personalizado no Bitly
    const safeDocument = documentValue || "SemDocumento";
    const customTitle = `Carrinho Abandonado – Cliente (${safeDocument})`;

    const bodyToSend = {
      long_url: longUrl,
      title: customTitle
    };

    if (domain) {
      bodyToSend.domain = domain;
    }

    const resp = await fetch("https://api-ssl.bitly.com/v4/shorten", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(bodyToSend),
    });

    const data = await resp.json();

    if (!resp.ok) {
      return {
        statusCode: 500,
        body: JSON.stringify({ error: "Bitly error", status: resp.status, detail: data })
      };
    }

    return {
      statusCode: 200,
      body: JSON.stringify({
        status: "ok",
        original_with_utm: longUrl,
        short: data.link,
        title_set: customTitle,
        bitly_response: data
      })
    };

  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};