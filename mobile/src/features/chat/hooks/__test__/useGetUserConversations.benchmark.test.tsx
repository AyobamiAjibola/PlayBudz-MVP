
// // import { useGetUserConversations } from "../useGetUserConversations";
// // run test: npx jest useGetUserConversations.benchmark.test.tsx --runInBand


import { useState } from "react";
import { Pressable, Text } from "react-native";
import {
  act,
  render,
  fireEvent,
  waitFor,
} from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";

jest.mock("@/api/axios", () => ({
  __esModule: true,
  api: jest.requireActual("axios").create(),
}));

import { api } from "@/api/axios";
import { _useGetUserConversations } from "../useGetConversations";
import { useGetUserConversations } from "../_/useGetConversations";

const mock = new MockAdapter(api);

let requestCount = 0;

const delays: Record<string, number> = {
  a: 300,
  ab: 200,
  abc: 50,
};

beforeEach(() => {
  requestCount = 0;
  mock.reset();

  mock.onGet("chat/get-user-conversations").reply(async (config) => {
    requestCount++;

    const search = config.params?.search ?? "";

    await new Promise((resolve) =>
      setTimeout(resolve, delays[search] ?? 10)
    );

    return [
      200,
      {
        data: [{ id: search, name: search }],
        pagination: {
          page: 1,
          total: 1,
        },
      },
    ];
  });
});

afterAll(() => {
  mock.restore();
});

function TestComponent() {
  const [search, setSearch] = useState("a");

  const { conversations, error, isError } =
    useGetUserConversations({ search });

  return (
    <>
      <Pressable
        testID="search-ab"
        onPress={() => setSearch("ab")}
      >
        <Text>Search ab</Text>
      </Pressable>

      <Pressable
        testID="search-abc"
        onPress={() => setSearch("abc")}
      >
        <Text>Search abc</Text>
      </Pressable>

      <Text testID="conversation-result">
        {conversations[0]?.id ?? "empty"}
      </Text>

      {isError && (
        <Text testID="conversation-error">
          {String(error)}
        </Text>
      )}
    </>
  );
}

describe("Conversation hook benchmark", () => {
  it("should preserve the latest search result", async () => {
    const screen = render(<TestComponent />);

    await waitFor(() => {
      expect(requestCount).toBe(1);
    });

    fireEvent.press(screen.getByTestId("search-ab"));

    await waitFor(() => {
      expect(requestCount).toBe(2);
    });

    fireEvent.press(screen.getByTestId("search-abc"));

    await waitFor(() => {
      expect(requestCount).toBe(3);
    });

    await waitFor(() => {
      expect(
        screen.getByTestId("conversation-result").props.children
      ).toBe("abc");
    });

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 350));
    });

    expect(
      screen.getByTestId("conversation-result").props.children
    ).toBe("abc");

    console.log("Total Axios requests:", requestCount);
  });
});
