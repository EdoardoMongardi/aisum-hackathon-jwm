"""Errors the API turns into {"error": {"code": ..., "message": ...}} with an HTTP status.

Raise these from routes, the store and Lofi; src/main.py has the one handler. Messages are
shown to users as they are, so write them in plain, friendly words.
"""


class CorgiftError(Exception):
    status = 400
    code = "BAD_REQUEST"

    def __init__(self, message: str):
        super().__init__(message)
        self.message = message


class NotFound(CorgiftError):
    status, code = 404, "NOT_FOUND"


class NotMember(CorgiftError):
    status, code = 403, "NOT_MEMBER"


class NotOrganizer(CorgiftError):
    status, code = 403, "NOT_ORGANIZER"


class NotLucky(CorgiftError):
    status, code = 409, "NOT_LUCKY"


class ExchangeDrawn(CorgiftError):
    status, code = 409, "EXCHANGE_DRAWN"


class ExchangeFull(CorgiftError):
    status, code = 409, "EXCHANGE_FULL"


class TooFewParticipants(CorgiftError):
    status, code = 409, "TOO_FEW_PARTICIPANTS"


class NotDrawn(CorgiftError):
    status, code = 409, "NOT_DRAWN"


class NoAmountYet(CorgiftError):
    status, code = 409, "NO_AMOUNT_YET"


class TicketTaken(CorgiftError):
    status, code = 409, "TICKET_TAKEN"


class AlreadyHasTicket(CorgiftError):
    status, code = 409, "ALREADY_HAS_TICKET"


class QuizNotDone(CorgiftError):
    status, code = 409, "QUIZ_NOT_DONE"


class NotYet(CorgiftError):
    status, code = 409, "NOT_YET"


class LimitReached(CorgiftError):
    status, code = 429, "LIMIT_REACHED"


class LofiUnavailable(CorgiftError):
    status, code = 503, "LOFI_UNAVAILABLE"


class NotEveryoneFinished(CorgiftError):
    status, code = 409, "NOT_EVERYONE_FINISHED"


class Removed(CorgiftError):
    status, code = 403, "REMOVED"


class TooLate(CorgiftError):
    status, code = 409, "TOO_LATE"


class Invalid(CorgiftError):
    """Bad input the form should have caught: a past gift day, an amount out of range."""
    status, code = 422, "VALIDATION"
