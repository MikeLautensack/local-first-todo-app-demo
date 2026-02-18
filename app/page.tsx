import { ReplicacheProvider } from "./replicache-provider";
import TodoApp from "./components/todo-app";

export default function Home() {
  return (
    <ReplicacheProvider>
      <TodoApp />
    </ReplicacheProvider>
  );
}
