const imaps = require("imap-simple");
const { simpleParser } = require("mailparser");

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
    const uid = event.queryStringParameters?.uid;

    if (!uid) {
      return jsonResponse(400, {
        success: false,
        message: "Missing email UID."
      });
    }

    if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
      return jsonResponse(500, {
        success: false,
        message: "Missing Gmail environment variables."
      });
    }

    const config = {
      imap: {
        user: process.env.GMAIL_USER,
        password: process.env.GMAIL_APP_PASSWORD,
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

    const searchCriteria = [["UID", uid]];
    const fetchOptions = {
      bodies: [""],
      markSeen: false,
      struct: true
    };

    const messages = await connection.search(searchCriteria, fetchOptions);

    if (!messages.length) {
      safeClose(connection);
      return jsonResponse(404, {
        success: false,
        message: "Email not found."
      });
    }

    const rawPart = messages[0].parts.find((part) => part.which === "");
    if (!rawPart) {
      safeClose(connection);
      return jsonResponse(500, {
        success: false,
        message: "Could not load email body."
      });
    }

    const parsed = await simpleParser(rawPart.body);

    safeClose(connection);

    return jsonResponse(200, {
      success: true,
      email: {
        uid,
        from: parsed.from?.text || "Unknown sender",
        to: parsed.to?.text || "",
        subject: parsed.subject || "(No Subject)",
        date: parsed.date || null,
        text: parsed.text || "",
        html: parsed.html || null
      }
    });
  } catch (error) {
    console.error("READ EMAIL ERROR:", {
      message: error.message,
      code: error.code,
      source: error.source,
      stack: error.stack
    });

    safeClose(connection);

    return jsonResponse(500, {
      success: false,
      message: "Failed to read email.",
      error: error.message,
      code: error.code || null
    });
  }
};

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
