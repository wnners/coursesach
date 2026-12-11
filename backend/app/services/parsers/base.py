from abc import ABC, abstractmethod


class Parser(ABC):
    name = "base"

    @abstractmethod
    async def search(self, url, max_pages=2):
        raise NotImplementedError
