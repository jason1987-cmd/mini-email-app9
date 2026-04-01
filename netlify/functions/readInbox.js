const imaps = require("imap-simple");

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") {
    return jsonResponse(200, { success: true, message: "OK" });
  }

  if (event.httpMethod !== "GET") {
    return jsonResponse(405, {
      success: false,
      message: "Method Not Allowed"
    });
  }

  let connection;

  try {
    const gmailUser = process.env.GMAIL_USER;
    const gmailAppPassword = process.env.GMAIL_APP_PASSWORD;

    if (!gmailUser || !gmailAppPassword) {
      return jsonResponse(500, {
        success: false,
        message: "Missing Gmail environment variables."
      });
    }

    const config = {
      imap: {
        user: gmailUser,
        password: gmailAppPassword,
        host: "imap.gmail.com",
        port: 993,
        tls: true,
        authTimeout: 10000,
        connTimeout: 10000,
        tlsTimeout: 10000,
        keepalive: false,
        tlsOptions: {
          rejectUnauthorized: false
        }
      }
    };

    connection = await imaps.connect(config);
    await connection.openBox("INBOX");

    const searchCriteria = ["ALL"];
    const fetchOptions = {
      bodies: ["HEADER.FIELDS (FROM SUBJECT DATE)"],
      struct: true,
      markSeen: false
    };

    const messages = await connection.search(searchCriteria, fetchOptions);
    const latestMessages = messages.slice(-10).reverse();

    const inbox = latestMessages.map((item) => {
      const headerPart = item.parts.find(
        (part) => typeof part.which === "string" && part.which.includes("HEADER.FIELDS")
      );

      const body = headerPart?.body || {};

      return {
        uid: item.attributes?.uid || null,
        from: getHeaderValue(body, "from", "Unknown sender"),
        subject: getHeaderValue(body, "subject", "(No Subject)"),
        date: getHeaderValue(body, "date", null)
      };
    });

    safeClose(connection);

    return jsonResponse(200, {
      success: true,
      count: inbox.length,
      emails: inbox
    });
  } catch (error) {
    console.error("IMAP ERROR:", {
      message: error.message,
      code: error.code,
      source: error.source,
      stack: error.stack
    });

    safeClose(connection);

    return jsonResponse(500, {
      success: false,
      message: "Failed to read inbox.",
      error: error.message,
      code: error.code || null
    });
  }
};

function getHeaderValue(body, key, fallback = null) {
  const value = body?.[key];
  return Array.isArray(value) && value.length > 0 ? value[0] : fallback;
}

function safeClose(connection) {
  if (!connection) return;
  try {
    connection.end();
  } catch (closeError) {
    console.error("IMAP CLOSE ERROR:", closeError.message);
  }
}

function jsonResponse(statusCode, payload) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store"
    },
    body: JSON.stringify(payload)
  };
}
