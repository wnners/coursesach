from .olx import OlxParser

PARSERS = {
    "olx": OlxParser,
}


def get_parser(name):
    parser = PARSERS.get(name)
    if not parser:
        raise ValueError(f"unknown parser: {name}")
    return parser()
