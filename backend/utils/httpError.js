// An error that carries an HTTP status. Throw it for expected problems such as
// "campaign closed" or "already pledged"; errorHandler() turns it into a clear answer.
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

module.exports = { HttpError };
